import threading
import uuid

import pytest
from django.core.exceptions import ValidationError
from django.db import connection

from apps.catalog.models import Product
from apps.inventory import services as inventory_services
from apps.inventory.models import InventoryBalance, InventoryMovement
from apps.notifications.models import Notification
from apps.orders import services as order_services
from apps.orders.models import Order
from tests.utils import (
    add_stock,
    api_client,
    make_category,
    make_customer,
    make_org,
    make_product,
    make_user,
    make_warehouse,
)

pytestmark = pytest.mark.django_db


def product_payload(category, sku="SKU-1", name="Widget", **extra):
    payload = {
        "name": name,
        "sku": sku,
        "category": str(category.id),
        "cost_price": "60.00",
        "selling_price": "100.00",
        "reorder_level": 5,
    }
    payload.update(extra)
    return payload


def test_sku_is_unique_per_organization_but_reusable_across_tenants(
    owner, org, other_owner, other_org
):
    category = make_category(org)
    other_category = make_category(other_org)
    client = api_client(owner, org)
    payload = product_payload(category, sku="ABC-1")

    assert client.post("/api/v1/products/", payload, format="json").status_code == 201
    duplicate = client.post("/api/v1/products/", payload, format="json")
    assert duplicate.status_code == 400
    assert "sku" in duplicate.data["errors"]

    assert (
        api_client(other_owner, other_org)
        .post("/api/v1/products/", product_payload(other_category, sku="ABC-1"), format="json")
        .status_code
        == 201
    )


def test_negative_prices_are_rejected(owner, org):
    category = make_category(org)
    client = api_client(owner, org)
    response = client.post(
        "/api/v1/products/",
        product_payload(category, sku="NEG-1", selling_price="-1.00"),
        format="json",
    )
    assert response.status_code == 400
    assert "selling_price" in response.data["errors"]
    assert not Product.objects.filter(sku="NEG-1").exists()


def test_archived_product_cannot_be_ordered_and_can_be_restored(owner, org, manager):
    category = make_category(org)
    product = make_product(org, category=category, sku="ARCH-1", name="Archived Item")
    warehouse = make_warehouse(org)
    customer = make_customer(org)
    add_stock(org, warehouse, product, 10)
    client = api_client(owner, org)

    archived = client.post(f"/api/v1/products/{product.id}/archive/")
    assert archived.status_code == 200
    assert archived.data["is_active"] is False

    blocked = api_client(manager, org).post(
        "/api/v1/orders/",
        {
            "customer": str(customer.id),
            "warehouse": str(warehouse.id),
            "items": [{"product": str(product.id), "quantity": 1}],
        },
        format="json",
    )
    assert blocked.status_code == 400
    assert "archived" in blocked.data["detail"].lower()

    restored = client.post(f"/api/v1/products/{product.id}/unarchive/")
    assert restored.data["is_active"] is True


def test_product_with_history_cannot_be_deleted(owner, org, manager):
    category = make_category(org)
    product = make_product(org, category=category)
    warehouse = make_warehouse(org)
    customer = make_customer(org)
    add_stock(org, warehouse, product, 5)
    order_services.create_order(
        organization=org,
        actor=manager,
        customer_id=customer.id,
        warehouse_id=warehouse.id,
        items=[{"product": product.id, "quantity": 1}],
    )
    response = api_client(owner, org).delete(f"/api/v1/products/{product.id}/")
    assert response.status_code == 409
    assert Product.objects.filter(id=product.id).exists()


def test_category_with_products_cannot_be_deleted(owner, org):
    category = make_category(org)
    make_product(org, category=category)
    response = api_client(owner, org).delete(f"/api/v1/categories/{category.id}/")
    assert response.status_code == 409


def test_warehouse_code_unique_per_org(owner, org, other_owner, other_org):
    client = api_client(owner, org)
    first = client.post("/api/v1/warehouses/", {"name": "Main", "code": "wh-1"}, format="json")
    assert first.status_code == 201
    assert first.data["code"] == "WH-1"
    duplicate = client.post(
        "/api/v1/warehouses/", {"name": "Second", "code": "WH-1"}, format="json"
    )
    assert duplicate.status_code == 400
    other = api_client(other_owner, other_org).post(
        "/api/v1/warehouses/", {"name": "Other Main", "code": "WH-1"}, format="json"
    )
    assert other.status_code == 201


def test_inactive_warehouse_cannot_receive_stock_or_take_orders(owner, org, manager):
    category = make_category(org)
    product = make_product(org, category=category)
    warehouse = make_warehouse(org, is_active=False)
    customer = make_customer(org)
    client = api_client(manager, org)

    adjustment = client.post(
        "/api/v1/inventory/adjustments/",
        {
            "warehouse": str(warehouse.id),
            "product": str(product.id),
            "movement_type": "OPENING",
            "quantity": 5,
            "reason": "Opening stock",
        },
        format="json",
    )
    assert adjustment.status_code == 400

    order = client.post(
        "/api/v1/orders/",
        {
            "customer": str(customer.id),
            "warehouse": str(warehouse.id),
            "items": [{"product": str(product.id), "quantity": 1}],
        },
        format="json",
    )
    assert order.status_code == 400


def test_opening_stock_creates_balance_and_movement(owner, org, manager):
    category = make_category(org)
    product = make_product(org, category=category)
    warehouse = make_warehouse(org)
    client = api_client(manager, org)

    response = client.post(
        "/api/v1/inventory/adjustments/",
        {
            "warehouse": str(warehouse.id),
            "product": str(product.id),
            "movement_type": "OPENING",
            "quantity": 12,
            "reason": "Opening stock count",
        },
        format="json",
    )
    assert response.status_code == 201
    assert response.data["balance"]["on_hand_quantity"] == 12
    assert response.data["balance"]["reserved_quantity"] == 0
    assert response.data["balance"]["available_quantity"] == 12
    assert response.data["movement"]["movement_type"] == "OPENING"
    assert response.data["movement"]["on_hand_delta"] == 12
    assert response.data["movement"]["reserved_delta"] == 0

    second = client.post(
        "/api/v1/inventory/adjustments/",
        {
            "warehouse": str(warehouse.id),
            "product": str(product.id),
            "movement_type": "OPENING",
            "quantity": 3,
            "reason": "Duplicate opening",
        },
        format="json",
    )
    assert second.status_code == 400
    balance = InventoryBalance.objects.get(organization=org, warehouse=warehouse, product=product)
    assert balance.on_hand_quantity == 12


def test_adjustment_cannot_make_stock_negative(owner, org, manager):
    product = make_product(org)
    warehouse = make_warehouse(org)
    add_stock(org, warehouse, product, 5)
    response = api_client(manager, org).post(
        "/api/v1/inventory/adjustments/",
        {
            "warehouse": str(warehouse.id),
            "product": str(product.id),
            "movement_type": "ADJUSTMENT_OUT",
            "quantity": 6,
            "reason": "Too many units out",
        },
        format="json",
    )
    assert response.status_code == 400
    balance = InventoryBalance.objects.get(organization=org, warehouse=warehouse, product=product)
    assert balance.on_hand_quantity == 5


def test_category_product_customer_and_supplier_create_via_api(owner, org, manager):
    client = api_client(manager, org)
    category = client.post(
        "/api/v1/categories/", {"name": "Audio & Video", "description": "Sound"}, format="json"
    )
    assert category.status_code == 201, category.data
    assert category.data["slug"]

    product = client.post(
        "/api/v1/products/",
        {
            "name": "Speaker",
            "sku": "API-1",
            "category": category.data["id"],
            "cost_price": "10.00",
            "selling_price": "20.00",
            "reorder_level": 2,
        },
        format="json",
    )
    assert product.status_code == 201, product.data

    customer = client.post(
        "/api/v1/customers/",
        {
            "name": "API Customer",
            "email": "api@example.com",
            "addresses": [
                {
                    "address_type": "SHIPPING",
                    "line1": "1 Road",
                    "city": "Mumbai",
                    "is_default": True,
                }
            ],
        },
        format="json",
    )
    assert customer.status_code == 201, customer.data
    assert customer.data["addresses"][0]["city"] == "Mumbai"

    updated = client.patch(
        f"/api/v1/customers/{customer.data['id']}/",
        {"name": "API Customer Renamed", "addresses": []},
        format="json",
    )
    assert updated.status_code == 200, updated.data
    assert updated.data["name"] == "API Customer Renamed"
    assert updated.data["addresses"] == []

    supplier = client.post(
        "/api/v1/suppliers/", {"name": "API Supplier", "email": "sup@example.com"}, format="json"
    )
    assert supplier.status_code == 201, supplier.data


def test_inventory_low_stock_filter(owner, org, staff):
    low_product = make_product(org, name="Low Widget", sku="LOW-1", reorder_level=5)
    ok_product = make_product(org, name="Healthy Widget", sku="OK-1", reorder_level=2)
    warehouse = make_warehouse(org)
    add_stock(org, warehouse, low_product, 5)
    add_stock(org, warehouse, ok_product, 10)
    client = api_client(staff, org)

    low = client.get("/api/v1/inventory/?low_stock=true")
    assert low.status_code == 200
    assert low.data["count"] == 1
    assert low.data["results"][0]["product"]["id"] == str(low_product.id)
    assert low.data["results"][0]["available_quantity"] == 5

    healthy = client.get("/api/v1/inventory/?low_stock=false")
    assert healthy.status_code == 200
    assert [row["product"]["id"] for row in healthy.data["results"]] == [str(ok_product.id)]


def test_adjustment_idempotency_key_prevents_double_apply(owner, org, manager):
    product = make_product(org)
    warehouse = make_warehouse(org)
    add_stock(org, warehouse, product, 5)
    key = str(uuid.uuid4())
    client = api_client(manager, org)
    payload = {
        "warehouse": str(warehouse.id),
        "product": str(product.id),
        "movement_type": "ADJUSTMENT_IN",
        "quantity": 4,
        "reason": "Found stock",
    }
    first = client.post(
        "/api/v1/inventory/adjustments/", payload, format="json", HTTP_IDEMPOTENCY_KEY=key
    )
    second = client.post(
        "/api/v1/inventory/adjustments/", payload, format="json", HTTP_IDEMPOTENCY_KEY=key
    )
    assert first.status_code == 201 and second.status_code == 201
    assert InventoryMovement.objects.filter(reference_id=key).count() == 1
    balance = InventoryBalance.objects.get(organization=org, warehouse=warehouse, product=product)
    assert balance.on_hand_quantity == 9


def test_movements_are_immutable(owner, org, manager):
    product = make_product(org)
    warehouse = make_warehouse(org)
    movement, _ = add_stock(org, warehouse, product, 5)
    movement.on_hand_delta = 999
    with pytest.raises(ValidationError):
        movement.save()
    with pytest.raises(ValidationError):
        movement.delete()
    assert InventoryMovement.objects.get(id=movement.id).on_hand_delta == 5


def test_ledger_matches_balances_across_order_lifecycle(owner, org, manager):
    category = make_category(org)
    product = make_product(org, category=category, selling_price="100.00")
    warehouse = make_warehouse(org)
    customer = make_customer(org)
    add_stock(org, warehouse, product, 10)

    order = order_services.create_order(
        organization=org,
        actor=manager,
        customer_id=customer.id,
        warehouse_id=warehouse.id,
        items=[{"product": product.id, "quantity": 3}],
    )
    balance = InventoryBalance.objects.get(organization=org, warehouse=warehouse, product=product)
    assert (balance.on_hand_quantity, balance.reserved_quantity) == (10, 3)
    assert balance.available_quantity == 7
    reservation = InventoryMovement.objects.get(
        organization=org, movement_type="RESERVATION", reference_id=order.id, product=product
    )
    assert (reservation.on_hand_delta, reservation.reserved_delta) == (0, 3)

    # Cancel: release exactly once.
    order_services.cancel_order(organization=org, order_id=order.id, actor=manager)
    order_services.cancel_order(organization=org, order_id=order.id, actor=manager)
    balance.refresh_from_db()
    assert (balance.on_hand_quantity, balance.reserved_quantity) == (10, 0)
    assert (
        InventoryMovement.objects.filter(
            organization=org, movement_type="RESERVATION_RELEASE", reference_id=order.id
        ).count()
        == 1
    )

    # New order goes through fulfilment; stock is consumed once on shipment.
    order2 = order_services.create_order(
        organization=org,
        actor=manager,
        customer_id=customer.id,
        warehouse_id=warehouse.id,
        items=[{"product": product.id, "quantity": 4}],
    )
    payment_order = order_services.create_order(
        organization=org,
        actor=manager,
        customer_id=customer.id,
        warehouse_id=warehouse.id,
        items=[{"product": product.id, "quantity": 2}],
    )
    # Cancel unneeded extra orders so only order2 is fulfilled.
    order_services.cancel_order(organization=org, order_id=payment_order.id, actor=manager)

    from apps.payments import services as payment_services

    payment_services.confirm_payment(
        organization=org, order_id=order2.id, actor=manager, idempotency_key=str(uuid.uuid4())
    )
    order_services.start_processing(organization=org, order_id=order2.id, actor=manager)
    order_services.ship_order(organization=org, order_id=order2.id, actor=manager)
    balance.refresh_from_db()
    assert (balance.on_hand_quantity, balance.reserved_quantity) == (6, 0)

    for each in InventoryBalance.objects.filter(
        organization=org, warehouse=warehouse, product=product
    ):
        on_hand = sum(
            m.on_hand_delta
            for m in InventoryMovement.objects.filter(
                organization=org, warehouse=warehouse, product=product
            )
        )
        reserved = sum(
            m.reserved_delta
            for m in InventoryMovement.objects.filter(
                organization=org, warehouse=warehouse, product=product
            )
        )
        assert each.on_hand_quantity == on_hand
        assert each.reserved_quantity == reserved


def test_low_stock_notification_is_created_and_deduped(owner, org, manager):
    product = make_product(org, reorder_level=10, name="Low Item")
    warehouse = make_warehouse(org)
    add_stock(org, warehouse, product, 10)
    assert (
        Notification.objects.filter(organization=org, type="LOW_STOCK", recipient=owner).count()
        == 1
    )

    inventory_services.adjust_stock(
        organization=org,
        warehouse=warehouse,
        product=product,
        movement_type="ADJUSTMENT_OUT",
        quantity=2,
        reason="Usage",
        actor=manager,
    )
    assert (
        Notification.objects.filter(organization=org, type="LOW_STOCK", recipient=owner).count()
        == 1
    )
    assert (
        Notification.objects.filter(organization=org, type="LOW_STOCK", recipient=manager).count()
        == 1
    )


@pytest.mark.django_db(transaction=True)
def test_concurrent_orders_cannot_oversell_last_unit(owner, org):
    product = make_product(org, selling_price="100.00")
    warehouse = make_warehouse(org)
    add_stock(org, warehouse, product, 1)
    customers = [make_customer(org, f"Race Customer {i}", f"race{i}@example.com") for i in range(2)]

    barrier = threading.Barrier(2)
    results = []

    def worker(customer):
        try:
            barrier.wait(timeout=10)
            order = order_services.create_order(
                organization=org,
                actor=owner,
                customer_id=customer.id,
                warehouse_id=warehouse.id,
                items=[{"product": product.id, "quantity": 1}],
            )
            results.append(("ok", order.id))
        except Exception as exc:  # noqa: BLE001
            results.append(("error", type(exc).__name__))
        finally:
            connection.close()

    threads = [threading.Thread(target=worker, args=(customer,)) for customer in customers]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)

    assert sorted(kind for kind, _ in results) == ["error", "ok"]
    assert ("error", "InsufficientStockError") in results
    assert Order.objects.filter(organization=org).count() == 1
    balance = InventoryBalance.objects.get(organization=org, warehouse=warehouse, product=product)
    assert (balance.on_hand_quantity, balance.reserved_quantity) == (1, 1)
    assert (
        InventoryMovement.objects.filter(organization=org, movement_type="RESERVATION").count() == 1
    )
