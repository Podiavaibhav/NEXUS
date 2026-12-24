import uuid
from datetime import datetime
from decimal import Decimal
from zoneinfo import ZoneInfo

import pytest
from django.utils import timezone

from apps.orders import services as order_services
from apps.orders.models import Order
from apps.payments import services as payment_services
from apps.procurement import services as procurement_services
from tests.utils import (
    add_stock,
    api_client,
    make_category,
    make_customer,
    make_org,
    make_product,
    make_supplier,
    make_user,
    make_warehouse,
)

pytestmark = pytest.mark.django_db


@pytest.fixture
def data(owner, org, manager):
    org.timezone = "Asia/Kolkata"
    org.save()
    category = make_category(org)
    product = make_product(
        org,
        category=category,
        name="Top Seller",
        sku="TOP-1",
        selling_price="100.00",
        cost_price="60.00",
        reorder_level=2,
    )
    spare = make_product(
        org,
        category=category,
        name="Spare",
        sku="SPR-1",
        selling_price="50.00",
        cost_price="20.00",
        reorder_level=100,
    )
    warehouse = make_warehouse(org)
    customer = make_customer(org, "Metrics Customer", "metrics@example.com")
    add_stock(org, warehouse, product, 20)
    add_stock(org, warehouse, spare, 5)  # 5 <= reorder_level 100 -> low stock
    return {
        "category": category,
        "product": product,
        "spare": spare,
        "warehouse": warehouse,
        "customer": customer,
        "manager_client": api_client(manager, org),
    }


def make_order(org, actor, data, items, status="pending"):
    order = order_services.create_order(
        organization=org,
        actor=actor,
        customer_id=data["customer"].id,
        warehouse_id=data["warehouse"].id,
        items=items,
    )
    if status == "pending":
        return order
    if status == "cancelled":
        order_services.cancel_order(organization=org, order_id=order.id, actor=actor)
        return order
    payment_services.confirm_payment(
        organization=org, order_id=order.id, actor=actor, idempotency_key=str(uuid.uuid4())
    )
    if status == "confirmed":
        return order
    order_services.start_processing(organization=org, order_id=order.id, actor=actor)
    if status == "processing":
        return order
    order_services.ship_order(organization=org, order_id=order.id, actor=actor)
    if status == "shipped":
        return order
    order_services.deliver_order(organization=org, order_id=order.id, actor=actor)
    return order


def test_empty_dataset_returns_zero_values(owner, org):
    client = api_client(owner, org)
    response = client.get("/api/v1/analytics/overview/?range=30d")
    assert response.status_code == 200
    metrics = response.data["metrics"]
    assert metrics["revenue"] == "0.00"
    assert metrics["orders_count"] == 0
    assert metrics["qualifying_orders_count"] == 0
    assert metrics["average_order_value"] == "0.00"
    assert metrics["successful_payments_total"] == "0.00"
    assert metrics["low_stock_count"] == 0
    assert metrics["inventory_valuation"] == "0.00"
    assert response.data["recent_orders"] == []

    trend = client.get("/api/v1/analytics/revenue/?range=7d")
    assert trend.status_code == 200
    assert len(trend.data["points"]) == 7
    assert all(point["revenue"] == "0.00" for point in trend.data["points"])


def test_overview_metrics_follow_documented_revenue_rule(owner, org, manager, data):
    # Qualifying: delivered 200.00, confirmed 150.00 -> revenue 350.00
    make_order(org, manager, data, [{"product": data["product"].id, "quantity": 2}], "delivered")
    make_order(
        org,
        manager,
        data,
        [
            {"product": data["product"].id, "quantity": 1},
            {"product": data["spare"].id, "quantity": 1},
        ],
        "confirmed",
    )
    # Non-qualifying: pending 100.00, cancelled 100.00, failed-payment 100.00
    make_order(org, manager, data, [{"product": data["product"].id, "quantity": 1}], "pending")
    make_order(org, manager, data, [{"product": data["product"].id, "quantity": 1}], "cancelled")
    failed = make_order(
        org, manager, data, [{"product": data["product"].id, "quantity": 1}], "pending"
    )
    payment_services.fail_payment(
        organization=org, order_id=failed.id, actor=manager, idempotency_key=str(uuid.uuid4())
    )

    client = api_client(owner, org)
    response = client.get("/api/v1/analytics/overview/?range=30d")
    metrics = response.data["metrics"]
    assert metrics["revenue"] == "350.00"
    assert metrics["orders_count"] == 5
    assert metrics["qualifying_orders_count"] == 2
    assert metrics["average_order_value"] == "175.00"
    # Successful payments: delivered (200) + confirmed (150) only.
    assert metrics["successful_payments_total"] == "350.00"
    # Low stock: spare (available 5 <= 100); product has 20-3=17 available > 2.
    assert metrics["low_stock_count"] == 1
    assert response.data["low_stock"][0]["sku"] == "SPR-1"
    # Valuation: 17*60 + 5*20 = 1020 + 100 = 1120? Product on_hand is still 20 (pending held reservation, no consumption);
    # delivered consumed 2 -> 18 on_hand. Spare on_hand 5.
    assert metrics["inventory_valuation"] == "1180.00"  # 18*60 + 5*20

    breakdown = {row["status"]: row["count"] for row in response.data["order_status_breakdown"]}
    assert breakdown["DELIVERED"] == 1
    assert breakdown["CONFIRMED"] == 1
    assert breakdown["PENDING_PAYMENT"] == 1
    assert breakdown["CANCELLED"] == 1
    assert breakdown["PAYMENT_FAILED"] == 1
    assert breakdown["SHIPPED"] == 0

    top = client.get("/api/v1/analytics/top-products/?range=30d")
    assert top.data["results"][0]["sku"] == "TOP-1"
    assert top.data["results"][0]["quantity_sold"] == 3
    assert top.data["results"][0]["revenue"] == "300.00"
    assert top.data["results"][1]["sku"] == "SPR-1"

    inventory = client.get("/api/v1/analytics/inventory/")
    assert inventory.data["inventory_valuation"] == "1180.00"
    assert inventory.data["low_stock_count"] == 1


def test_analytics_is_organization_scoped(owner, org, manager, data, other_owner, other_org):
    make_order(org, manager, data, [{"product": data["product"].id, "quantity": 5}], "confirmed")
    other_client = api_client(other_owner, other_org)
    response = other_client.get("/api/v1/analytics/overview/?range=30d")
    assert response.status_code == 200
    assert response.data["metrics"]["revenue"] == "0.00"
    assert response.data["metrics"]["orders_count"] == 0
    assert response.data["recent_orders"] == []


def test_custom_date_range_and_timezone_boundaries(owner, org, manager, data):
    org.timezone = "Asia/Kolkata"
    org.save()
    tz = ZoneInfo("Asia/Kolkata")
    order = make_order(
        org, manager, data, [{"product": data["product"].id, "quantity": 1}], "confirmed"
    )
    # 2026-01-01 00:30 IST == 2025-12-31 19:00 UTC
    local_dt = datetime(2026, 1, 1, 0, 30, tzinfo=tz)
    Order.objects.filter(id=order.id).update(created_at=local_dt)

    client = api_client(owner, org)
    included = client.get(
        "/api/v1/analytics/overview/?range=custom&date_from=2026-01-01&date_to=2026-01-01"
    )
    assert included.status_code == 200
    assert included.data["metrics"]["revenue"] == "100.00"

    excluded = client.get(
        "/api/v1/analytics/overview/?range=custom&date_from=2025-12-31&date_to=2025-12-31"
    )
    assert excluded.status_code == 200
    assert excluded.data["metrics"]["revenue"] == "0.00"

    half_open = client.get(
        "/api/v1/analytics/overview/?range=custom&date_from=2026-01-01&date_to=2026-01-02"
    )
    assert half_open.data["metrics"]["revenue"] == "100.00"

    assert client.get("/api/v1/analytics/overview/?range=bogus").status_code == 400
    assert client.get("/api/v1/analytics/overview/?range=custom").status_code == 400
    assert (
        client.get(
            "/api/v1/analytics/overview/?range=custom&date_from=2026-01-02&date_to=2026-01-01"
        ).status_code
        == 400
    )


def test_csv_exports_and_injection_protection(owner, org, manager, data):
    data["customer"].name = "=cmd|' /C calc'!A0"
    data["customer"].save()
    make_order(org, manager, data, [{"product": data["product"].id, "quantity": 2}], "confirmed")
    client = api_client(owner, org)

    orders_csv = client.get("/api/v1/exports/orders/?range=30d")
    assert orders_csv.status_code == 200
    assert orders_csv["Content-Type"].startswith("text/csv")
    assert "attachment" in orders_csv["Content-Disposition"]
    content = orders_csv.content.decode()
    assert "order_number,created_at,customer" in content
    assert "'=cmd" in content  # dangerous formula characters are prefixed

    for path, expected_header in [
        ("/api/v1/exports/products/", "sku,name,category"),
        ("/api/v1/exports/inventory/", "warehouse_code,warehouse_name,sku"),
        ("/api/v1/exports/customers/", "name,email,phone"),
    ]:
        response = client.get(path)
        assert response.status_code == 200
        assert expected_header in response.content.decode().splitlines()[0]


def test_analytics_and_exports_require_management_role(org, staff, data):
    client = api_client(staff, org)
    for path in [
        "/api/v1/analytics/overview/",
        "/api/v1/analytics/revenue/",
        "/api/v1/analytics/top-products/",
        "/api/v1/analytics/inventory/",
        "/api/v1/exports/orders/",
        "/api/v1/exports/products/",
        "/api/v1/exports/inventory/",
        "/api/v1/exports/customers/",
    ]:
        assert client.get(path).status_code == 403


def test_purchase_order_due_reminder_task_is_idempotent(owner, org):
    from datetime import timedelta

    from apps.notifications.models import Notification
    from apps.notifications.tasks import purchase_order_due_reminders

    category = make_category(org)
    product = make_product(org, category=category)
    warehouse = make_warehouse(org)
    supplier = make_supplier(org)
    po = procurement_services.create_purchase_order(
        organization=org,
        actor=owner,
        supplier_id=supplier.id,
        warehouse_id=warehouse.id,
        items=[{"product": product.id, "quantity": 5}],
        expected_delivery_date=timezone.localdate() + timedelta(days=1),
    )
    procurement_services.submit_purchase_order(
        organization=org, actor=owner, purchase_order_id=po.id
    )

    first = purchase_order_due_reminders()
    second = purchase_order_due_reminders()
    assert first >= 1
    assert second == 0
    assert (
        Notification.objects.filter(
            organization=org, type="PURCHASE_ORDER_DUE", recipient=owner
        ).count()
        == 1
    )


_ = (Decimal, make_org, make_user)
