from django.db import transaction
from django.http import Http404

from apps.audit.services import log_action
from apps.catalog.models import Product
from apps.common.exceptions import ConflictError, DomainError
from apps.common.money import ZERO, money
from apps.customers.models import Customer
from apps.inventory.services import (
    consume_order_stock,
    release_order_reservation,
    reserve_for_order,
)
from apps.notifications.models import Notification
from apps.notifications.services import notify_order_event
from apps.organizations.services import allocate_sequence
from apps.warehouses.models import Warehouse

from .models import Order, OrderItem

PENDING_PAYMENT = Order.Status.PENDING_PAYMENT
PAYMENT_FAILED = Order.Status.PAYMENT_FAILED
CONFIRMED = Order.Status.CONFIRMED
PROCESSING = Order.Status.PROCESSING
SHIPPED = Order.Status.SHIPPED
DELIVERED = Order.Status.DELIVERED
CANCELLED = Order.Status.CANCELLED

ALLOWED_TRANSITIONS = {
    PENDING_PAYMENT: {CONFIRMED, PAYMENT_FAILED, CANCELLED},
    PAYMENT_FAILED: {PENDING_PAYMENT, CANCELLED},
    CONFIRMED: {PROCESSING, CANCELLED},
    PROCESSING: {SHIPPED, CANCELLED},
    SHIPPED: {DELIVERED},
    DELIVERED: set(),
    CANCELLED: set(),
}

CANCELLABLE_STATUSES = {PENDING_PAYMENT, PAYMENT_FAILED, CONFIRMED, PROCESSING}
PAID_STATUSES = {CONFIRMED, PROCESSING, SHIPPED, DELIVERED}
QUALIFYING_STATUSES = {CONFIRMED, PROCESSING, SHIPPED, DELIVERED}


def lock_order(*, organization, order_id) -> Order:
    order = (
        Order.objects.select_for_update(of=("self",))
        .select_related("organization", "warehouse", "customer", "created_by")
        .filter(id=order_id, organization=organization)
        .first()
    )
    if order is None:
        raise Http404
    return order


def ensure_transition(order: Order, target: str) -> None:
    if target not in ALLOWED_TRANSITIONS.get(order.status, set()):
        raise ConflictError(f"Cannot change order status from {order.status} to {target}.")


@transaction.atomic
def create_order(
    *, organization, actor, customer_id, warehouse_id, items, notes: str = "", ip_address=None
) -> Order:
    customer = Customer.objects.filter(id=customer_id, organization=organization).first()
    if customer is None:
        raise DomainError("Customer not found in this organization.", status_code=404)
    warehouse = Warehouse.objects.filter(id=warehouse_id, organization=organization).first()
    if warehouse is None:
        raise DomainError("Warehouse not found in this organization.", status_code=404)
    if not warehouse.is_active:
        raise DomainError("Inactive warehouses cannot be used for new orders.")
    if not items:
        raise DomainError("Add at least one order item.")

    merged: dict = {}
    for raw in items:
        product_id = raw["product"]
        quantity = raw["quantity"]
        if not isinstance(quantity, int) or quantity <= 0:
            raise DomainError("Item quantities must be positive whole numbers.")
        merged[product_id] = merged.get(product_id, 0) + quantity

    products = {
        product.id: product
        for product in Product.objects.filter(organization=organization, id__in=list(merged))
    }
    if len(products) != len(merged):
        raise DomainError(
            "One or more products were not found in this organization.", status_code=404
        )
    for product in products.values():
        if not product.is_active:
            raise DomainError(f"{product.name} is archived and cannot be added to new orders.")

    sequence = allocate_sequence(organization.id, "next_order_seq")
    order_number = f"ORD-{sequence:06d}"

    order = Order(
        organization=organization,
        order_number=order_number,
        customer=customer,
        warehouse=warehouse,
        status=PENDING_PAYMENT,
        currency_code=organization.currency_code,
        notes=notes or "",
        created_by=actor,
    )

    subtotal = ZERO
    pending_items = []
    for product_id in sorted(merged, key=str):
        product = products[product_id]
        quantity = merged[product_id]
        unit_price = money(product.selling_price)
        line_subtotal = money(unit_price * quantity)
        subtotal = money(subtotal + line_subtotal)
        pending_items.append(
            OrderItem(
                organization=organization,
                product=product,
                sku_snapshot=product.sku,
                name_snapshot=product.name,
                unit_price_snapshot=unit_price,
                quantity=quantity,
                line_subtotal=line_subtotal,
            )
        )

    order.subtotal = subtotal
    order.discount_total = ZERO
    order.tax_total = ZERO
    order.grand_total = subtotal
    order.save()
    for item in pending_items:
        item.order = order
        item.save()

    reserve_for_order(order=order)

    log_action(
        organization=organization,
        actor=actor,
        action="order.created",
        resource_type="order",
        resource_id=order.id,
        metadata={
            "order_number": order.order_number,
            "grand_total": str(order.grand_total),
            "item_count": len(pending_items),
        },
        ip_address=ip_address,
    )
    return order


@transaction.atomic
def start_processing(*, organization, order_id, actor, ip_address=None) -> Order:
    order = lock_order(organization=organization, order_id=order_id)
    ensure_transition(order, PROCESSING)
    order.status = PROCESSING
    order.save(update_fields=["status", "updated_at"])
    log_action(
        organization=organization,
        actor=actor,
        action="order.status_changed",
        resource_type="order",
        resource_id=order.id,
        metadata={"order_number": order.order_number, "from": CONFIRMED, "to": PROCESSING},
        ip_address=ip_address,
    )
    return order


@transaction.atomic
def ship_order(*, organization, order_id, actor, ip_address=None) -> Order:
    order = lock_order(organization=organization, order_id=order_id)
    ensure_transition(order, SHIPPED)
    consume_order_stock(order=order, actor=actor)
    order.status = SHIPPED
    order.save(update_fields=["status", "updated_at"])
    log_action(
        organization=organization,
        actor=actor,
        action="order.status_changed",
        resource_type="order",
        resource_id=order.id,
        metadata={"order_number": order.order_number, "from": PROCESSING, "to": SHIPPED},
        ip_address=ip_address,
    )
    notify_order_event(
        order=order,
        notification_type=Notification.Type.ORDER_SHIPPED,
        title=f"Order {order.order_number} shipped",
        message=f"Order {order.order_number} for {order.customer.name} has been shipped.",
    )
    return order


@transaction.atomic
def deliver_order(*, organization, order_id, actor, ip_address=None) -> Order:
    order = lock_order(organization=organization, order_id=order_id)
    ensure_transition(order, DELIVERED)
    order.status = DELIVERED
    order.save(update_fields=["status", "updated_at"])
    log_action(
        organization=organization,
        actor=actor,
        action="order.status_changed",
        resource_type="order",
        resource_id=order.id,
        metadata={"order_number": order.order_number, "from": SHIPPED, "to": DELIVERED},
        ip_address=ip_address,
    )
    notify_order_event(
        order=order,
        notification_type=Notification.Type.ORDER_DELIVERED,
        title=f"Order {order.order_number} delivered",
        message=f"Order {order.order_number} for {order.customer.name} has been delivered.",
    )
    return order


@transaction.atomic
def cancel_order(*, organization, order_id, actor, reason: str = "", ip_address=None) -> Order:
    order = lock_order(organization=organization, order_id=order_id)
    if order.status == CANCELLED:
        return order
    if order.status not in CANCELLABLE_STATUSES:
        raise ConflictError(
            f"Orders in status {order.status} cannot be cancelled. "
            "Shipped or delivered orders must use a return workflow."
        )
    previous_status = order.status
    release_order_reservation(
        order=order,
        actor=actor,
        reason=f"Cancelled {order.order_number}" + (f": {reason}" if reason else ""),
    )
    order.status = CANCELLED
    order.save(update_fields=["status", "updated_at"])
    log_action(
        organization=organization,
        actor=actor,
        action="order.cancelled",
        resource_type="order",
        resource_id=order.id,
        metadata={
            "order_number": order.order_number,
            "from": previous_status,
            "reason": reason or "",
        },
        ip_address=ip_address,
    )
    notify_order_event(
        order=order,
        notification_type=Notification.Type.ORDER_CANCELLED,
        title=f"Order {order.order_number} cancelled",
        message=f"Order {order.order_number} for {order.customer.name} was cancelled.",
    )
    return order
