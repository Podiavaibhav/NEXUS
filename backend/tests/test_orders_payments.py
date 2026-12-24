import pytest
from django.db import connection

from apps.inventory.models import InventoryBalance, InventoryMovement
from apps.orders import services as order_services
from apps.orders.models import Order
from apps.organizations.models import Organization
from apps.payments.models import Payment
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


@pytest.fixture
def shop(owner, org, manager):
    category = make_category(org)
    product = make_product(org, category=category, name="Widget", sku="W-1", selling_price="100.00")
    second = make_product(org, category=category, name="Gadget", sku="G-1", selling_price="49.50")
    warehouse = make_warehouse(org)
    customer = make_customer(org)
    add_stock(org, warehouse, product, 20)
    add_stock(org, warehouse, second, 20)
    return {
        "product": product,
        "second": second,
        "warehouse": warehouse,
        "customer": customer,
        "manager_client": api_client(manager, org),
    }


def create_order(client, shop, items=None):
    items = items or [{"product": str(shop["product"].id), "quantity": 2}]
    return client.post(
        "/api/v1/orders/",
        {
            "customer": str(shop["customer"].id),
            "warehouse": str(shop["warehouse"].id),
            "items": items,
        },
        format="json",
    )


def test_order_totals_are_computed_on_backend_and_client_cannot_override(shop):
    client = shop["manager_client"]
    product = shop["product"]
    response = client.post(
        "/api/v1/orders/",
        {
            "customer": str(shop["customer"].id),
            "warehouse": str(shop["warehouse"].id),
            "subtotal": "1.00",
            "grand_total": "1.00",
            "items": [
                {
                    "product": str(product.id),
                    "quantity": 3,
                    "unit_price_snapshot": "1.00",
                    "line_subtotal": "1.00",
                }
            ],
        },
        format="json",
    )
    assert response.status_code == 201
    data = response.data
    assert data["status"] == "PENDING_PAYMENT"
    assert data["subtotal"] == "300.00"
    assert data["grand_total"] == "300.00"
    assert data["tax_total"] == "0.00"
    assert data["order_number"] == "ORD-000001"
    assert data["items"][0]["unit_price_snapshot"] == "100.00"
    assert data["items"][0]["line_subtotal"] == "300.00"
    assert data["allowed_transitions"] == ["CANCELLED", "CONFIRMED", "PAYMENT_FAILED"]

    balance = InventoryBalance.objects.get(
        organization=shop["product"].organization,
        warehouse=shop["warehouse"],
        product=product,
    )
    assert (balance.on_hand_quantity, balance.reserved_quantity) == (20, 3)


def test_rounding_uses_decimal(shop):
    response = create_order(
        shop["manager_client"],
        shop,
        [{"product": str(shop["second"].id), "quantity": 3}],
    )
    assert response.status_code == 201
    assert response.data["grand_total"] == "148.50"


def test_order_creation_is_atomic_when_one_line_is_out_of_stock(owner, org, manager):
    category = make_category(org)
    enough = make_product(org, category=category, name="Enough", sku="E-1")
    short = make_product(org, category=category, name="Short", sku="S-1")
    warehouse = make_warehouse(org)
    customer = make_customer(org)
    add_stock(org, warehouse, enough, 10)
    add_stock(org, warehouse, short, 1)
    client = api_client(manager, org)

    response = create_order(
        client,
        {
            "product": enough,
            "warehouse": warehouse,
            "customer": customer,
        },
        [
            {"product": str(enough.id), "quantity": 2},
            {"product": str(short.id), "quantity": 3},
        ],
    )
    assert response.status_code == 409
    assert Order.objects.filter(organization=org).count() == 0
    assert InventoryMovement.objects.filter(organization=org).count() == 2  # only opening movements
    assert (
        InventoryBalance.objects.get(
            organization=org, warehouse=warehouse, product=enough
        ).reserved_quantity
        == 0
    )
    assert (
        InventoryBalance.objects.get(
            organization=org, warehouse=warehouse, product=short
        ).reserved_quantity
        == 0
    )
    org.refresh_from_db()
    assert org.next_order_seq == 1


def test_price_snapshot_survives_product_price_change(shop):
    response = create_order(shop["manager_client"], shop)
    assert response.status_code == 201
    product = shop["product"]
    product.selling_price = "250.00"
    product.save()
    order = Order.objects.get(id=response.data["id"])
    item = order.items.get()
    assert str(item.unit_price_snapshot) == "100.00"
    assert str(order.grand_total) == "200.00"

    newer = create_order(shop["manager_client"], shop)
    assert newer.data["grand_total"] == "500.00"


def test_payment_confirmation_is_idempotent_and_requires_key(shop):
    order = create_order(
        shop["manager_client"], shop, [{"product": str(shop["product"].id), "quantity": 1}]
    ).data
    client = shop["manager_client"]
    url = f"/api/v1/orders/{order['id']}/confirm-payment/"

    missing = client.post(url, {}, format="json")
    assert missing.status_code == 400
    assert "Idempotency-Key" in missing.data["detail"]

    key = "pay-key-1"
    first = client.post(url, {}, format="json", HTTP_IDEMPOTENCY_KEY=key)
    assert first.status_code == 200
    assert first.data["created"] is True
    assert first.data["order"]["status"] == "CONFIRMED"
    assert first.data["payment"]["status"] == "SUCCEEDED"
    assert first.data["payment"]["provider"] == "SANDBOX"
    assert first.data["order"]["allowed_transitions"] == ["CANCELLED", "PROCESSING"]

    replay = client.post(url, {}, format="json", HTTP_IDEMPOTENCY_KEY=key)
    assert replay.status_code == 200
    assert replay.data["created"] is False
    assert replay.data["payment"]["id"] == first.data["payment"]["id"]
    assert Payment.objects.filter(order_id=order["id"], status="SUCCEEDED").count() == 1

    different_key = client.post(url, {}, format="json", HTTP_IDEMPOTENCY_KEY="pay-key-2")
    assert different_key.status_code == 409
    assert Payment.objects.filter(order_id=order["id"], status="SUCCEEDED").count() == 1


def test_idempotency_key_cannot_be_reused_for_another_order(shop):
    client = shop["manager_client"]
    first = create_order(client, shop)
    second = create_order(client, shop)
    url = f"/api/v1/orders/{first.data['id']}/confirm-payment/"
    assert client.post(url, {}, format="json", HTTP_IDEMPOTENCY_KEY="shared-key").status_code == 200
    other_url = f"/api/v1/orders/{second.data['id']}/confirm-payment/"
    assert (
        client.post(other_url, {}, format="json", HTTP_IDEMPOTENCY_KEY="shared-key").status_code
        == 409
    )


def test_failed_payment_keeps_reservation_and_allows_retry(shop):
    client = shop["manager_client"]
    order = create_order(client, shop).data
    balance = InventoryBalance.objects.get(
        organization=shop["product"].organization,
        warehouse=shop["warehouse"],
        product=shop["product"],
    )

    fail_url = f"/api/v1/orders/{order['id']}/fail-payment/"
    failed = client.post(
        fail_url,
        {"reason": "Card declined in sandbox"},
        format="json",
        HTTP_IDEMPOTENCY_KEY="fail-1",
    )
    assert failed.status_code == 200
    assert failed.data["order"]["status"] == "PAYMENT_FAILED"
    assert failed.data["payment"]["status"] == "FAILED"
    assert failed.data["payment"]["failure_reason"] == "Card declined in sandbox"
    balance.refresh_from_db()
    assert (balance.on_hand_quantity, balance.reserved_quantity) == (20, 2)

    # Retry payment from PAYMENT_FAILED with a new key.
    confirm_url = f"/api/v1/orders/{order['id']}/confirm-payment/"
    retried = client.post(confirm_url, {}, format="json", HTTP_IDEMPOTENCY_KEY="pay-retry-1")
    assert retried.status_code == 200
    assert retried.data["order"]["status"] == "CONFIRMED"
    assert Payment.objects.filter(order_id=order["id"]).count() == 2


def test_invalid_transitions_are_rejected(shop):
    client = shop["manager_client"]
    order = create_order(client, shop).data
    base = f"/api/v1/orders/{order['id']}"

    assert client.post(f"{base}/deliver/", {}, format="json").status_code == 409
    assert client.post(f"{base}/ship/", {}, format="json").status_code == 409
    assert client.post(f"{base}/start-processing/", {}, format="json").status_code == 409

    client.post(f"{base}/confirm-payment/", {}, format="json", HTTP_IDEMPOTENCY_KEY="k1")
    assert client.post(f"{base}/ship/", {}, format="json").status_code == 409
    assert client.post(f"{base}/deliver/", {}, format="json").status_code == 409
    assert (
        client.post(
            f"{base}/confirm-payment/", {}, format="json", HTTP_IDEMPOTENCY_KEY="k2"
        ).status_code
        == 409
    )


def test_fulfilment_consumes_stock_once_and_blocks_late_cancel(shop):
    client = shop["manager_client"]
    order = create_order(client, shop).data
    oid = order["id"]
    balance = InventoryBalance.objects.get(
        organization=shop["product"].organization,
        warehouse=shop["warehouse"],
        product=shop["product"],
    )
    client.post(
        f"/api/v1/orders/{oid}/confirm-payment/", {}, format="json", HTTP_IDEMPOTENCY_KEY="p1"
    )

    processing = client.post(f"/api/v1/orders/{oid}/start-processing/", {}, format="json")
    assert processing.data["status"] == "PROCESSING"
    assert processing.data["is_cancellable"] is True

    shipped = client.post(f"/api/v1/orders/{oid}/ship/", {}, format="json")
    assert shipped.status_code == 200
    assert shipped.data["status"] == "SHIPPED"
    assert shipped.data["is_cancellable"] is False
    balance.refresh_from_db()
    assert (balance.on_hand_quantity, balance.reserved_quantity) == (18, 0)
    assert (
        InventoryMovement.objects.filter(
            organization=shop["product"].organization, movement_type="SALE", reference_id=oid
        ).count()
        == 1
    )

    assert client.post(f"/api/v1/orders/{oid}/cancel/", {}, format="json").status_code == 409
    delivered = client.post(f"/api/v1/orders/{oid}/deliver/", {}, format="json")
    assert delivered.status_code == 200
    assert delivered.data["status"] == "DELIVERED"
    balance.refresh_from_db()
    assert (balance.on_hand_quantity, balance.reserved_quantity) == (18, 0)
    assert client.post(f"/api/v1/orders/{oid}/cancel/", {}, format="json").status_code == 409


def test_cancel_from_processing_releases_reservation_and_is_idempotent(shop):
    client = shop["manager_client"]
    order = create_order(client, shop).data
    oid = order["id"]
    client.post(
        f"/api/v1/orders/{oid}/confirm-payment/", {}, format="json", HTTP_IDEMPOTENCY_KEY="p2"
    )
    client.post(f"/api/v1/orders/{oid}/start-processing/", {}, format="json")

    first = client.post(
        f"/api/v1/orders/{oid}/cancel/", {"reason": "Customer request"}, format="json"
    )
    assert first.status_code == 200
    assert first.data["status"] == "CANCELLED"

    second = client.post(f"/api/v1/orders/{oid}/cancel/", {}, format="json")
    assert second.status_code == 200
    assert second.data["status"] == "CANCELLED"

    balance = InventoryBalance.objects.get(
        organization=shop["product"].organization,
        warehouse=shop["warehouse"],
        product=shop["product"],
    )
    assert (balance.on_hand_quantity, balance.reserved_quantity) == (20, 0)
    assert (
        InventoryMovement.objects.filter(
            organization=shop["product"].organization,
            movement_type="RESERVATION_RELEASE",
            reference_id=oid,
        ).count()
        == 1
    )
    assert (
        client.post(
            f"/api/v1/orders/{oid}/confirm-payment/", {}, format="json", HTTP_IDEMPOTENCY_KEY="p3"
        ).status_code
        == 409
    )


def test_cancelled_order_cannot_be_cancelled_twice_via_release(shop):
    client = shop["manager_client"]
    order = create_order(client, shop).data
    oid = order["id"]
    client.post(f"/api/v1/orders/{oid}/cancel/", {}, format="json")
    client.post(f"/api/v1/orders/{oid}/cancel/", {}, format="json")
    balance = InventoryBalance.objects.get(
        organization=shop["product"].organization,
        warehouse=shop["warehouse"],
        product=shop["product"],
    )
    assert balance.reserved_quantity == 0
    assert (
        InventoryMovement.objects.filter(
            organization=shop["product"].organization,
            movement_type="RESERVATION_RELEASE",
            reference_id=oid,
        ).count()
        == 1
    )


def test_staff_can_process_orders(owner, org, staff):
    category = make_category(org)
    product = make_product(org, category=category)
    warehouse = make_warehouse(org)
    customer = make_customer(org)
    add_stock(org, warehouse, product, 5)
    client = api_client(staff, org)

    created = create_order(
        client,
        {
            "product": product,
            "warehouse": warehouse,
            "customer": customer,
        },
        [{"product": str(product.id), "quantity": 1}],
    )
    assert created.status_code == 201
    oid = created.data["id"]
    assert (
        client.post(
            f"/api/v1/orders/{oid}/confirm-payment/",
            {},
            format="json",
            HTTP_IDEMPOTENCY_KEY="staff-1",
        ).status_code
        == 200
    )
    assert (
        client.post(f"/api/v1/orders/{oid}/start-processing/", {}, format="json").status_code == 200
    )
    assert client.post(f"/api/v1/orders/{oid}/ship/", {}, format="json").status_code == 200
    assert client.post(f"/api/v1/orders/{oid}/deliver/", {}, format="json").status_code == 200
    payments = client.get(f"/api/v1/payments/?order={oid}")
    assert payments.status_code == 200
    assert len(payments.data["results"]) == 1


def test_order_list_filters_and_tenant_scope(owner, org, manager, other_owner, other_org):
    category = make_category(org)
    product = make_product(org, category=category)
    warehouse = make_warehouse(org)
    customer = make_customer(org)
    add_stock(org, warehouse, product, 10)
    client = api_client(manager, org)
    created = create_order(
        client, {"product": product, "warehouse": warehouse, "customer": customer}
    )
    order_id = created.data["id"]

    # Other tenant cannot see or act on the order.
    other_client = api_client(other_owner, other_org)
    assert other_client.get("/api/v1/orders/").data["results"] == []
    assert other_client.get(f"/api/v1/orders/{order_id}/").status_code == 404
    assert (
        other_client.post(
            f"/api/v1/orders/{order_id}/confirm-payment/",
            {},
            format="json",
            HTTP_IDEMPOTENCY_KEY="x1",
        ).status_code
        == 404
    )

    # Owner sees it and can filter by status.
    owner_client = api_client(owner, org)
    listed = owner_client.get("/api/v1/orders/?status=PENDING_PAYMENT")
    assert listed.data["count"] == 1
    assert owner_client.get("/api/v1/orders/?status=DELIVERED").data["count"] == 0
    assert owner_client.get(f"/api/v1/orders/{order_id}/").data["order_number"] == "ORD-000001"


_ = (connection, Organization, make_org, make_user)
