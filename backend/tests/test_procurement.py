import uuid

import pytest

from apps.inventory.models import InventoryBalance, InventoryMovement
from apps.procurement import services as procurement_services
from apps.procurement.models import GoodsReceipt, PurchaseOrder
from tests.utils import (
    api_client,
    make_category,
    make_org,
    make_product,
    make_supplier,
    make_user,
    make_warehouse,
)

pytestmark = pytest.mark.django_db


@pytest.fixture
def setup(owner, org, manager):
    category = make_category(org)
    product_a = make_product(
        org, category=category, name="Alpha", sku="ALPHA-1", cost_price="40.00"
    )
    product_b = make_product(org, category=category, name="Beta", sku="BETA-1", cost_price="25.00")
    warehouse = make_warehouse(org)
    supplier = make_supplier(org)
    return {
        "manager_client": api_client(manager, org),
        "owner_client": api_client(owner, org),
        "org": org,
        "products": [product_a, product_b],
        "warehouse": warehouse,
        "supplier": supplier,
    }


def po_payload(setup, items=None):
    items = items or [
        {"product": str(setup["products"][0].id), "quantity": 10},
        {"product": str(setup["products"][1].id), "quantity": 5},
    ]
    return {
        "supplier": str(setup["supplier"].id),
        "warehouse": str(setup["warehouse"].id),
        "items": items,
        "expected_delivery_date": "2026-12-31",
        "notes": "Test PO",
    }


def make_po(setup, client=None):
    client = client or setup["manager_client"]
    response = client.post("/api/v1/purchase-orders/", po_payload(setup), format="json")
    assert response.status_code == 201, response.data
    return response


def test_supplier_crud_is_tenant_scoped(owner, org, manager, other_owner, other_org):
    supplier = make_supplier(other_org, "Foreign Supplier", "foreign@example.com")
    client = setup_client = api_client(manager, org)
    created = client.post(
        "/api/v1/suppliers/",
        {"name": "Local Supplier", "email": "local@example.com"},
        format="json",
    )
    assert created.status_code == 201
    assert setup_client.get(f"/api/v1/suppliers/{supplier.id}/").status_code == 404
    assert setup_client.delete(f"/api/v1/suppliers/{supplier.id}/").status_code == 404
    assert setup_client.get("/api/v1/suppliers/").data["count"] == 1
    assert api_client(other_owner, other_org).get("/api/v1/suppliers/").data["count"] == 1


def test_staff_cannot_access_procurement(org, staff, setup):
    client = api_client(staff, org)
    assert client.get("/api/v1/suppliers/").status_code == 403
    assert client.get("/api/v1/purchase-orders/").status_code == 403


def test_create_purchase_order_defaults_and_validation(setup):
    client = setup["manager_client"]
    response = make_po(setup)
    data = response.data
    assert data["status"] == "DRAFT"
    assert data["purchase_order_number"] == "PO-000001"
    assert data["subtotal"] == "525.00"  # 10*40 + 5*25
    assert len(data["items"]) == 2
    assert all(item["quantity_received"] == 0 for item in data["items"])
    assert all(item["quantity_outstanding"] == item["quantity_ordered"] for item in data["items"])

    # Draft can be edited.
    updated = client.patch(
        f"/api/v1/purchase-orders/{data['id']}/",
        {
            "notes": "Updated note",
            "items": [
                {"product": str(setup["products"][0].id), "quantity": 4, "unit_cost": "41.50"}
            ],
        },
        format="json",
    )
    assert updated.status_code == 200
    assert updated.data["subtotal"] == "166.00"
    assert updated.data["notes"] == "Updated note"


def test_purchase_order_rejects_foreign_or_unknown_relations(
    owner, org, manager, other_owner, other_org
):
    other_supplier = make_supplier(other_org, "Foreign")
    other_warehouse = make_warehouse(other_org, "Foreign WH", "F-1")
    other_product = make_product(other_org, sku="FOR-9")
    own_product = make_product(org)
    own_warehouse = make_warehouse(org)
    own_supplier = make_supplier(org)
    client = api_client(manager, org)

    cases = [
        {
            "supplier": str(other_supplier.id),
            "warehouse": str(own_warehouse.id),
            "items": [{"product": str(own_product.id), "quantity": 1}],
        },
        {
            "supplier": str(own_supplier.id),
            "warehouse": str(other_warehouse.id),
            "items": [{"product": str(own_product.id), "quantity": 1}],
        },
        {
            "supplier": str(own_supplier.id),
            "warehouse": str(own_warehouse.id),
            "items": [{"product": str(other_product.id), "quantity": 1}],
        },
    ]
    for payload in cases:
        response = client.post("/api/v1/purchase-orders/", payload, format="json")
        assert response.status_code == 404
    assert PurchaseOrder.objects.count() == 0


def test_submit_and_cancel_rules(setup):
    client = setup["manager_client"]
    po = make_po(setup).data
    po_id = po["id"]

    submitted = client.post(f"/api/v1/purchase-orders/{po_id}/submit/", {}, format="json")
    assert submitted.status_code == 200
    assert submitted.data["status"] == "ORDERED"

    assert (
        client.post(f"/api/v1/purchase-orders/{po_id}/submit/", {}, format="json").status_code
        == 409
    )
    assert (
        client.patch(
            f"/api/v1/purchase-orders/{po_id}/", {"notes": "Nope"}, format="json"
        ).status_code
        == 409
    )

    cancelled = client.post(f"/api/v1/purchase-orders/{po_id}/cancel/", {}, format="json")
    assert cancelled.status_code == 200
    assert cancelled.data["status"] == "CANCELLED"

    draft = make_po(setup).data
    assert (
        client.post(f"/api/v1/purchase-orders/{draft['id']}/cancel/", {}, format="json").data[
            "status"
        ]
        == "CANCELLED"
    )
    assert (
        client.post(f"/api/v1/purchase-orders/{draft['id']}/submit/", {}, format="json").status_code
        == 409
    )


def test_partial_and_full_receipt_with_idempotency(setup, owner):
    client = setup["manager_client"]
    org = setup["org"]
    warehouse = setup["warehouse"]
    po = make_po(setup).data
    po_id = po["id"]
    client.post(f"/api/v1/purchase-orders/{po_id}/submit/", {}, format="json")
    items = client.get(f"/api/v1/purchase-orders/{po_id}/").data["items"]
    item_a = next(item for item in items if item["product"]["sku"] == "ALPHA-1")
    item_b = next(item for item in items if item["product"]["sku"] == "BETA-1")

    # Missing Idempotency-Key is rejected.
    assert (
        client.post(
            f"/api/v1/purchase-orders/{po_id}/receive/",
            {"lines": [{"item": item_a["id"], "quantity": 4}]},
            format="json",
        ).status_code
        == 400
    )

    key = str(uuid.uuid4())
    partial = client.post(
        f"/api/v1/purchase-orders/{po_id}/receive/",
        {"lines": [{"item": item_a["id"], "quantity": 4}], "notes": "First truck"},
        format="json",
        HTTP_IDEMPOTENCY_KEY=key,
    )
    assert partial.status_code == 201
    assert partial.data["created"] is True
    assert partial.data["purchase_order"]["status"] == "PARTIALLY_RECEIVED"
    assert partial.data["receipt"]["items"][0]["quantity"] == 4

    balance = InventoryBalance.objects.get(
        organization=org, warehouse=warehouse, product__sku="ALPHA-1"
    )
    assert balance.on_hand_quantity == 4
    assert (
        InventoryMovement.objects.get(
            organization=org,
            movement_type="PURCHASE_RECEIPT",
            reference_id=partial.data["receipt"]["id"],
        ).on_hand_delta
        == 4
    )

    # Replaying the same key does not add stock again.
    replay = client.post(
        f"/api/v1/purchase-orders/{po_id}/receive/",
        {"lines": [{"item": item_a["id"], "quantity": 4}]},
        format="json",
        HTTP_IDEMPOTENCY_KEY=key,
    )
    assert replay.status_code == 200
    assert replay.data["created"] is False
    assert replay.data["receipt"]["id"] == partial.data["receipt"]["id"]
    balance.refresh_from_db()
    assert balance.on_hand_quantity == 4
    assert GoodsReceipt.objects.filter(purchase_order_id=po_id).count() == 1

    # Over-receipt is rejected and changes nothing.
    over = client.post(
        f"/api/v1/purchase-orders/{po_id}/receive/",
        {"lines": [{"item": item_a["id"], "quantity": 7}]},
        format="json",
        HTTP_IDEMPOTENCY_KEY=str(uuid.uuid4()),
    )
    assert over.status_code == 409
    balance.refresh_from_db()
    assert balance.on_hand_quantity == 4

    # Cannot cancel a partially received purchase order.
    assert (
        client.post(f"/api/v1/purchase-orders/{po_id}/cancel/", {}, format="json").status_code
        == 409
    )

    # Receive the remaining quantities.
    final = client.post(
        f"/api/v1/purchase-orders/{po_id}/receive/",
        {"lines": [{"item": item_a["id"], "quantity": 6}, {"item": item_b["id"], "quantity": 5}]},
        format="json",
        HTTP_IDEMPOTENCY_KEY=str(uuid.uuid4()),
    )
    assert final.status_code == 201
    assert final.data["purchase_order"]["status"] == "RECEIVED"
    assert all(item["quantity_outstanding"] == 0 for item in final.data["purchase_order"]["items"])
    assert (
        InventoryBalance.objects.get(
            organization=org, warehouse=warehouse, product__sku="ALPHA-1"
        ).on_hand_quantity
        == 10
    )
    assert (
        InventoryBalance.objects.get(
            organization=org, warehouse=warehouse, product__sku="BETA-1"
        ).on_hand_quantity
        == 5
    )

    # Nothing more can be received on a completed order.
    assert (
        client.post(
            f"/api/v1/purchase-orders/{po_id}/receive/",
            {"lines": [{"item": item_a["id"], "quantity": 1}]},
            format="json",
            HTTP_IDEMPOTENCY_KEY=str(uuid.uuid4()),
        ).status_code
        == 409
    )

    # Receipt history is available.
    history = client.get(f"/api/v1/purchase-orders/{po_id}/receipts/")
    assert history.status_code == 200
    assert history.data["count"] == 2

    # Notification was created for managers.
    from apps.notifications.models import Notification

    assert Notification.objects.filter(
        organization=org, type="PURCHASE_ORDER_RECEIVED", recipient=owner
    ).exists()


def test_receipt_with_foreign_item_is_rejected(setup, other_org):
    client = setup["manager_client"]
    po = make_po(setup).data
    client.post(f"/api/v1/purchase-orders/{po['id']}/submit/", {}, format="json")
    foreign_product = make_product(other_org, sku="OTHER-X")
    response = client.post(
        f"/api/v1/purchase-orders/{po['id']}/receive/",
        {"lines": [{"item": str(foreign_product.id), "quantity": 1}]},
        format="json",
        HTTP_IDEMPOTENCY_KEY=str(uuid.uuid4()),
    )
    assert response.status_code == 400
    assert (
        InventoryMovement.objects.filter(
            organization=setup["org"], movement_type="PURCHASE_RECEIPT"
        ).count()
        == 0
    )


_ = (procurement_services, make_user, make_org)
