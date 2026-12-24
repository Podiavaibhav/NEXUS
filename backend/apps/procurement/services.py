from django.db import transaction
from django.http import Http404
from django.utils import timezone

from apps.audit.services import log_action
from apps.catalog.models import Product
from apps.common.exceptions import ConflictError, DomainError
from apps.common.money import ZERO, money
from apps.inventory.services import receive_purchase_line
from apps.notifications.services import notify_purchase_order_received
from apps.organizations.services import allocate_sequence
from apps.suppliers.models import Supplier
from apps.warehouses.models import Warehouse

from .models import GoodsReceipt, GoodsReceiptItem, PurchaseOrder, PurchaseOrderItem

DRAFT = PurchaseOrder.Status.DRAFT
ORDERED = PurchaseOrder.Status.ORDERED
PARTIALLY_RECEIVED = PurchaseOrder.Status.PARTIALLY_RECEIVED
RECEIVED = PurchaseOrder.Status.RECEIVED
CANCELLED = PurchaseOrder.Status.CANCELLED

RECEIVABLE_STATUSES = {ORDERED, PARTIALLY_RECEIVED}


def _prepare_items(organization, items):
    if not items:
        raise DomainError("Add at least one purchase order item.")
    merged: dict = {}
    for raw in items:
        product_id = raw["product"]
        quantity = raw["quantity"]
        unit_cost = raw.get("unit_cost")
        if not isinstance(quantity, int) or quantity <= 0:
            raise DomainError("Purchase quantities must be positive whole numbers.")
        if unit_cost is not None and unit_cost < 0:
            raise DomainError("Unit cost cannot be negative.")
        if product_id in merged:
            prev_qty, prev_cost = merged[product_id]
            if unit_cost is not None and prev_cost is not None and unit_cost != prev_cost:
                raise DomainError("Use one unit cost for each repeated product line.")
            merged[product_id] = (
                prev_qty + quantity,
                prev_cost if prev_cost is not None else unit_cost,
            )
        else:
            merged[product_id] = (quantity, unit_cost)

    products = {
        product.id: product
        for product in Product.objects.filter(organization=organization, id__in=list(merged))
    }
    if len(products) != len(merged):
        raise DomainError(
            "One or more products were not found in this organization.", status_code=404
        )

    prepared = []
    for product_id in sorted(merged, key=str):
        quantity, unit_cost = merged[product_id]
        product = products[product_id]
        if not product.is_active:
            raise DomainError(
                f"{product.name} is archived and cannot be added to new purchase orders."
            )
        cost = money(unit_cost if unit_cost is not None else product.cost_price)
        prepared.append({"product": product, "quantity": quantity, "unit_cost": cost})
    return prepared


@transaction.atomic
def create_purchase_order(
    *,
    organization,
    actor,
    supplier_id,
    warehouse_id,
    items,
    expected_delivery_date=None,
    notes: str = "",
    ip_address=None,
) -> PurchaseOrder:
    supplier = Supplier.objects.filter(id=supplier_id, organization=organization).first()
    if supplier is None:
        raise DomainError("Supplier not found in this organization.", status_code=404)
    warehouse = Warehouse.objects.filter(id=warehouse_id, organization=organization).first()
    if warehouse is None:
        raise DomainError("Warehouse not found in this organization.", status_code=404)
    if not warehouse.is_active:
        raise DomainError("Inactive warehouses cannot receive new purchase orders.")

    prepared = _prepare_items(organization, items)
    sequence = allocate_sequence(organization.id, "next_po_seq")
    purchase_order = PurchaseOrder.objects.create(
        organization=organization,
        purchase_order_number=f"PO-{sequence:06d}",
        supplier=supplier,
        warehouse=warehouse,
        status=DRAFT,
        expected_delivery_date=expected_delivery_date,
        subtotal=money(sum((line["unit_cost"] * line["quantity"] for line in prepared), ZERO)),
        notes=notes or "",
        created_by=actor,
    )
    for line in prepared:
        PurchaseOrderItem.objects.create(
            organization=organization,
            purchase_order=purchase_order,
            product=line["product"],
            quantity_ordered=line["quantity"],
            unit_cost_snapshot=line["unit_cost"],
        )
    log_action(
        organization=organization,
        actor=actor,
        action="purchase_order.created",
        resource_type="purchase_order",
        resource_id=purchase_order.id,
        metadata={
            "purchase_order_number": purchase_order.purchase_order_number,
            "subtotal": str(purchase_order.subtotal),
        },
        ip_address=ip_address,
    )
    return purchase_order


def _lock_purchase_order(organization, purchase_order_id) -> PurchaseOrder:
    purchase_order = (
        PurchaseOrder.objects.select_for_update(of=("self",))
        .select_related("organization", "supplier", "warehouse", "created_by")
        .filter(id=purchase_order_id, organization=organization)
        .first()
    )
    if purchase_order is None:
        raise Http404
    return purchase_order


@transaction.atomic
def update_purchase_order(
    *, organization, actor, purchase_order_id, data: dict, ip_address=None
) -> PurchaseOrder:
    purchase_order = _lock_purchase_order(organization, purchase_order_id)
    if purchase_order.status != DRAFT:
        raise ConflictError("Only draft purchase orders can be edited.")

    if "supplier" in data:
        supplier = Supplier.objects.filter(id=data["supplier"], organization=organization).first()
        if supplier is None:
            raise DomainError("Supplier not found in this organization.", status_code=404)
        purchase_order.supplier = supplier
    if "warehouse" in data:
        warehouse = Warehouse.objects.filter(
            id=data["warehouse"], organization=organization
        ).first()
        if warehouse is None:
            raise DomainError("Warehouse not found in this organization.", status_code=404)
        if not warehouse.is_active:
            raise DomainError("Inactive warehouses cannot receive new purchase orders.")
        purchase_order.warehouse = warehouse
    if "expected_delivery_date" in data:
        purchase_order.expected_delivery_date = data["expected_delivery_date"]
    if "notes" in data:
        purchase_order.notes = data["notes"] or ""
    if "items" in data:
        prepared = _prepare_items(organization, data["items"])
        purchase_order.items.all().delete()
        for line in prepared:
            PurchaseOrderItem.objects.create(
                organization=organization,
                purchase_order=purchase_order,
                product=line["product"],
                quantity_ordered=line["quantity"],
                unit_cost_snapshot=line["unit_cost"],
            )
        purchase_order.subtotal = money(
            sum((line["unit_cost"] * line["quantity"] for line in prepared), ZERO)
        )
    purchase_order.save()
    log_action(
        organization=organization,
        actor=actor,
        action="purchase_order.updated",
        resource_type="purchase_order",
        resource_id=purchase_order.id,
        metadata={"purchase_order_number": purchase_order.purchase_order_number},
        ip_address=ip_address,
    )
    return purchase_order


@transaction.atomic
def submit_purchase_order(
    *, organization, actor, purchase_order_id, ip_address=None
) -> PurchaseOrder:
    purchase_order = _lock_purchase_order(organization, purchase_order_id)
    if purchase_order.status != DRAFT:
        raise ConflictError(f"Cannot submit a purchase order in status {purchase_order.status}.")
    purchase_order.status = ORDERED
    purchase_order.save(update_fields=["status", "updated_at"])
    log_action(
        organization=organization,
        actor=actor,
        action="purchase_order.submitted",
        resource_type="purchase_order",
        resource_id=purchase_order.id,
        metadata={"purchase_order_number": purchase_order.purchase_order_number},
        ip_address=ip_address,
    )
    return purchase_order


@transaction.atomic
def cancel_purchase_order(
    *, organization, actor, purchase_order_id, ip_address=None
) -> PurchaseOrder:
    purchase_order = _lock_purchase_order(organization, purchase_order_id)
    if purchase_order.status == CANCELLED:
        return purchase_order
    if purchase_order.status == DRAFT:
        previous = DRAFT
    elif purchase_order.status == ORDERED:
        has_receipts = GoodsReceipt.objects.filter(purchase_order=purchase_order).exists()
        any_received = purchase_order.items.filter(quantity_received__gt=0).exists()
        if has_receipts or any_received:
            raise ConflictError(
                "Purchase orders with received goods cannot be cancelled in the MVP."
            )
        previous = ORDERED
    else:
        raise ConflictError(
            f"Purchase orders in status {purchase_order.status} cannot be cancelled."
        )
    purchase_order.status = CANCELLED
    purchase_order.save(update_fields=["status", "updated_at"])
    log_action(
        organization=organization,
        actor=actor,
        action="purchase_order.cancelled",
        resource_type="purchase_order",
        resource_id=purchase_order.id,
        metadata={
            "purchase_order_number": purchase_order.purchase_order_number,
            "from": previous,
        },
        ip_address=ip_address,
    )
    return purchase_order


@transaction.atomic
def receive_goods(
    *,
    organization,
    actor,
    purchase_order_id,
    idempotency_key: str | None,
    lines,
    notes: str = "",
    ip_address=None,
) -> tuple[GoodsReceipt, bool]:
    """Receive goods against a purchase order. Duplicate keys replay the first receipt."""
    key = (idempotency_key or "").strip()
    if not key:
        raise DomainError("An Idempotency-Key header is required for goods receipts.")
    if len(key) > 100:
        raise DomainError("Idempotency-Key must be 100 characters or fewer.")

    purchase_order = _lock_purchase_order(organization, purchase_order_id)

    existing = (
        GoodsReceipt.objects.filter(
            organization=organization, purchase_order=purchase_order, idempotency_key=key
        )
        .prefetch_related("items__product")
        .first()
    )
    if existing is not None:
        return existing, False

    if purchase_order.status not in RECEIVABLE_STATUSES:
        raise ConflictError(
            f"Goods cannot be received for a purchase order in status {purchase_order.status}."
        )
    if not purchase_order.warehouse.is_active:
        raise DomainError("Inactive warehouses cannot receive goods.")
    if not lines:
        raise DomainError("Enter at least one received quantity.")

    items = {
        item.id: item
        for item in PurchaseOrderItem.objects.select_for_update()
        .select_related("product")
        .filter(purchase_order=purchase_order)
    }

    merged: dict = {}
    for line in lines:
        item_id = line["item"]
        quantity = line["quantity"]
        if item_id not in items:
            raise DomainError("A receipt line references an item outside this purchase order.")
        if not isinstance(quantity, int) or quantity < 0:
            raise DomainError("Received quantities must be whole numbers of zero or more.")
        merged[item_id] = merged.get(item_id, 0) + quantity

    receipt_lines = []
    for item_id in sorted(merged, key=str):
        quantity = merged[item_id]
        if quantity == 0:
            continue
        item = items[item_id]
        if item.quantity_received + quantity > item.quantity_ordered:
            outstanding = item.quantity_ordered - item.quantity_received
            raise ConflictError(
                f"Over-receipt for {item.product.name}: outstanding quantity is {outstanding}."
            )
        receipt_lines.append((item, quantity))

    if not receipt_lines:
        raise DomainError("Enter a received quantity greater than zero for at least one item.")

    receipt = GoodsReceipt.objects.create(
        organization=organization,
        purchase_order=purchase_order,
        idempotency_key=key,
        received_by=actor,
        notes=(notes or "")[:500],
    )
    for item, quantity in receipt_lines:
        GoodsReceiptItem.objects.create(
            organization=organization,
            receipt=receipt,
            purchase_order_item=item,
            product=item.product,
            quantity=quantity,
            unit_cost_snapshot=item.unit_cost_snapshot,
        )
        item.quantity_received += quantity
        item.save(update_fields=["quantity_received"])

    for item, quantity in sorted(receipt_lines, key=lambda pair: str(pair[0].product_id)):
        receive_purchase_line(
            organization=organization,
            warehouse=purchase_order.warehouse,
            product=item.product,
            quantity=quantity,
            receipt=receipt,
            purchase_order=purchase_order,
            actor=actor,
        )

    still_outstanding = any(
        item.quantity_received < item.quantity_ordered for item in items.values()
    )
    purchase_order.status = PARTIALLY_RECEIVED if still_outstanding else RECEIVED
    purchase_order.save(update_fields=["status", "updated_at"])

    log_action(
        organization=organization,
        actor=actor,
        action="goods_received",
        resource_type="goods_receipt",
        resource_id=receipt.id,
        metadata={
            "purchase_order_number": purchase_order.purchase_order_number,
            "lines": [
                {
                    "item_id": str(item.id),
                    "product_id": str(item.product_id),
                    "quantity": quantity,
                }
                for item, quantity in receipt_lines
            ],
            "status": purchase_order.status,
            "received_at": timezone.now().isoformat(),
        },
        ip_address=ip_address,
    )
    notify_purchase_order_received(purchase_order=purchase_order, receipt=receipt)
    return receipt, True
