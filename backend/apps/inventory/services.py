import uuid

from django.db import IntegrityError, transaction

from apps.audit.services import log_action
from apps.common.exceptions import ConflictError, DomainError, InsufficientStockError
from apps.notifications.services import notify_low_stock

from .models import InventoryBalance, InventoryMovement

MANUAL_TYPES = {
    InventoryMovement.Type.OPENING,
    InventoryMovement.Type.ADJUSTMENT_IN,
    InventoryMovement.Type.ADJUSTMENT_OUT,
}


def _lock_balance(*, organization_id, warehouse_id, product_id) -> InventoryBalance:
    """Return a row-locked balance row, creating it safely if it does not exist."""
    lookup = {
        "organization_id": organization_id,
        "warehouse_id": warehouse_id,
        "product_id": product_id,
    }
    balance = InventoryBalance.objects.select_for_update().filter(**lookup).first()
    if balance is None:
        try:
            with transaction.atomic():
                InventoryBalance.objects.create(**lookup)
        except IntegrityError:
            # Another transaction created the row first; re-fetch it with a lock.
            pass
        balance = InventoryBalance.objects.select_for_update().get(**lookup)
    return balance


def _create_movement(**kwargs) -> InventoryMovement:
    try:
        with transaction.atomic():
            return InventoryMovement.objects.create(**kwargs)
    except IntegrityError:
        raise ConflictError("This stock event was already recorded.") from None


def _notify_if_low(organization_id, balance, product, warehouse):
    if product is not None:
        organization = warehouse.organization
        notify_low_stock(
            organization=organization, balance=balance, product=product, warehouse=warehouse
        )


@transaction.atomic
def adjust_stock(
    *,
    organization,
    warehouse,
    product,
    movement_type: str,
    quantity: int,
    reason: str,
    actor=None,
    idempotency_key: str | None = None,
):
    """Record opening stock or a manual adjustment with a row lock and audit record."""
    if movement_type not in MANUAL_TYPES:
        raise DomainError("Unsupported adjustment type.")
    if not isinstance(quantity, int) or quantity <= 0:
        raise DomainError("Quantity must be a positive whole number.")
    reason = (reason or "").strip()
    if len(reason) < 3:
        raise DomainError("A reason with at least 3 characters is required.")
    if warehouse.organization_id != organization.id or product.organization_id != organization.id:
        raise DomainError("Warehouse or product not found in this organization.", status_code=404)
    if not warehouse.is_active:
        raise DomainError("Inactive warehouses cannot receive stock.")

    reference_id = None
    if idempotency_key:
        try:
            reference_id = uuid.UUID(str(idempotency_key))
        except ValueError:
            raise DomainError("Idempotency-Key must be a UUID for stock adjustments.") from None
        existing = InventoryMovement.objects.filter(
            organization=organization,
            movement_type=movement_type,
            reference_type="adjustment",
            reference_id=reference_id,
            warehouse=warehouse,
            product=product,
        ).first()
        if existing is not None:
            balance = InventoryBalance.objects.get(
                organization=organization, warehouse=warehouse, product=product
            )
            return existing, balance
    reference_id = reference_id or uuid.uuid4()

    if (
        movement_type == InventoryMovement.Type.OPENING
        and InventoryMovement.objects.filter(
            organization=organization, warehouse=warehouse, product=product
        ).exists()
    ):
        raise DomainError(
            "Opening stock is already recorded for this product and warehouse. Use an adjustment."
        )

    on_hand_delta = (
        quantity
        if movement_type in (InventoryMovement.Type.OPENING, InventoryMovement.Type.ADJUSTMENT_IN)
        else -quantity
    )

    balance = _lock_balance(
        organization_id=organization.id, warehouse_id=warehouse.id, product_id=product.id
    )
    new_on_hand = balance.on_hand_quantity + on_hand_delta
    if new_on_hand < 0:
        raise DomainError("This adjustment would make on-hand stock negative.")
    if new_on_hand < balance.reserved_quantity:
        raise DomainError("This adjustment would make on-hand stock lower than reserved stock.")
    balance.on_hand_quantity = new_on_hand
    balance.save(update_fields=["on_hand_quantity", "updated_at"])

    movement = _create_movement(
        organization_id=organization.id,
        warehouse_id=warehouse.id,
        product_id=product.id,
        movement_type=movement_type,
        on_hand_delta=on_hand_delta,
        reserved_delta=0,
        reference_type="adjustment",
        reference_id=reference_id,
        reason=reason,
        performed_by=actor if getattr(actor, "is_authenticated", False) else None,
    )
    log_action(
        organization=organization,
        actor=actor,
        action="inventory.adjusted",
        resource_type="inventory_balance",
        resource_id=balance.id,
        metadata={
            "warehouse_id": str(warehouse.id),
            "product_id": str(product.id),
            "movement_type": movement_type,
            "quantity": quantity,
            "resulting_on_hand": balance.on_hand_quantity,
            "reason": reason,
        },
        ip_address=None,
    )
    _notify_if_low(organization.id, balance, product, warehouse)
    return movement, balance


@transaction.atomic
def reserve_for_order(*, order) -> None:
    """Reserve stock for every order line. Must run inside the order transaction."""
    warehouse = order.warehouse
    if not warehouse.is_active:
        raise DomainError("Inactive warehouses cannot fulfil new orders.")
    items = sorted(
        order.items.select_related("product").all(), key=lambda item: str(item.product_id)
    )
    for item in items:
        balance = _lock_balance(
            organization_id=order.organization_id,
            warehouse_id=warehouse.id,
            product_id=item.product_id,
        )
        available = balance.on_hand_quantity - balance.reserved_quantity
        if available < item.quantity:
            raise InsufficientStockError(
                f"Not enough available stock for {item.name_snapshot} ({item.sku_snapshot}). "
                f"Available: {available}, requested: {item.quantity}."
            )
        balance.reserved_quantity += item.quantity
        balance.save(update_fields=["reserved_quantity", "updated_at"])
        _create_movement(
            organization_id=order.organization_id,
            warehouse_id=warehouse.id,
            product_id=item.product_id,
            movement_type=InventoryMovement.Type.RESERVATION,
            on_hand_delta=0,
            reserved_delta=item.quantity,
            reference_type="order",
            reference_id=order.id,
            reason=f"Reserved for {order.order_number}",
            performed_by=order.created_by,
        )
        _notify_if_low(order.organization_id, balance, item.product, warehouse)


@transaction.atomic
def release_order_reservation(*, order, actor=None, reason: str | None = None) -> None:
    """Release reserved stock for a cancelled order exactly once."""
    warehouse = order.warehouse
    items = sorted(
        order.items.select_related("product").all(), key=lambda item: str(item.product_id)
    )
    for item in items:
        balance = _lock_balance(
            organization_id=order.organization_id,
            warehouse_id=warehouse.id,
            product_id=item.product_id,
        )
        if balance.reserved_quantity < item.quantity:
            raise ConflictError(
                f"Reserved stock for {item.name_snapshot} is already released or consumed."
            )
        balance.reserved_quantity -= item.quantity
        balance.save(update_fields=["reserved_quantity", "updated_at"])
        _create_movement(
            organization_id=order.organization_id,
            warehouse_id=warehouse.id,
            product_id=item.product_id,
            movement_type=InventoryMovement.Type.RESERVATION_RELEASE,
            on_hand_delta=0,
            reserved_delta=-item.quantity,
            reference_type="order",
            reference_id=order.id,
            reason=reason or f"Reservation released for {order.order_number}",
            performed_by=actor,
        )


@transaction.atomic
def consume_order_stock(*, order, actor=None) -> None:
    """Consume reserved stock on shipment: reduce on-hand and reserved together."""
    warehouse = order.warehouse
    items = sorted(
        order.items.select_related("product").all(), key=lambda item: str(item.product_id)
    )
    for item in items:
        balance = _lock_balance(
            organization_id=order.organization_id,
            warehouse_id=warehouse.id,
            product_id=item.product_id,
        )
        if balance.on_hand_quantity < item.quantity or balance.reserved_quantity < item.quantity:
            raise ConflictError(
                f"Stock for {item.name_snapshot} cannot be consumed. Reservation is missing."
            )
        balance.on_hand_quantity -= item.quantity
        balance.reserved_quantity -= item.quantity
        balance.save(update_fields=["on_hand_quantity", "reserved_quantity", "updated_at"])
        _create_movement(
            organization_id=order.organization_id,
            warehouse_id=warehouse.id,
            product_id=item.product_id,
            movement_type=InventoryMovement.Type.SALE,
            on_hand_delta=-item.quantity,
            reserved_delta=-item.quantity,
            reference_type="order",
            reference_id=order.id,
            reason=f"Shipped for {order.order_number}",
            performed_by=actor,
        )
        _notify_if_low(order.organization_id, balance, item.product, warehouse)


@transaction.atomic
def receive_purchase_line(
    *,
    organization,
    warehouse,
    product,
    quantity: int,
    receipt,
    purchase_order,
    actor=None,
) -> InventoryBalance:
    """Increase on-hand stock for a goods receipt line."""
    balance = _lock_balance(
        organization_id=organization.id, warehouse_id=warehouse.id, product_id=product.id
    )
    balance.on_hand_quantity += quantity
    balance.save(update_fields=["on_hand_quantity", "updated_at"])
    _create_movement(
        organization_id=organization.id,
        warehouse_id=warehouse.id,
        product_id=product.id,
        movement_type=InventoryMovement.Type.PURCHASE_RECEIPT,
        on_hand_delta=quantity,
        reserved_delta=0,
        reference_type="goods_receipt",
        reference_id=receipt.id,
        reason=f"Received against {purchase_order.purchase_order_number}",
        performed_by=actor if getattr(actor, "is_authenticated", False) else None,
    )
    return balance
