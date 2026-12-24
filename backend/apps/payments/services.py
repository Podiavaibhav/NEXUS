import uuid

from django.db import transaction

from apps.audit.services import log_action
from apps.common.exceptions import ConflictError, DomainError
from apps.notifications.models import Notification
from apps.notifications.services import notify_order_event
from apps.orders.services import (
    CANCELLED,
    CONFIRMED,
    PAID_STATUSES,
    PAYMENT_FAILED,
    PENDING_PAYMENT,
    lock_order,
)

from .models import Payment


def _validate_key(idempotency_key: str | None) -> str:
    key = (idempotency_key or "").strip()
    if not key:
        raise DomainError("An Idempotency-Key header is required for payment actions.")
    if len(key) > 100:
        raise DomainError("Idempotency-Key must be 100 characters or fewer.")
    return key


def _provider_reference() -> str:
    return f"SBX-{uuid.uuid4().hex[:16].upper()}"


@transaction.atomic
def confirm_payment(
    *, organization, order_id, actor, idempotency_key: str | None, ip_address=None
) -> tuple[Payment, bool]:
    """Confirm a sandbox payment. Returns (payment, created). Replays are idempotent."""
    key = _validate_key(idempotency_key)
    order = lock_order(organization=organization, order_id=order_id)

    existing = Payment.objects.filter(
        organization=organization, provider=Payment.Provider.SANDBOX, idempotency_key=key
    ).first()
    if existing is not None:
        if existing.order_id != order.id:
            raise ConflictError("This idempotency key was already used for a different order.")
        return existing, False

    if order.status in PAID_STATUSES:
        raise ConflictError("This order is already paid.")
    if order.status == CANCELLED:
        raise ConflictError("Cancelled orders cannot be paid.")
    if order.status not in (PENDING_PAYMENT, PAYMENT_FAILED):
        raise ConflictError(f"Orders in status {order.status} cannot be paid.")

    previous_status = order.status
    if order.status == PAYMENT_FAILED:
        order.status = PENDING_PAYMENT
    payment = Payment.objects.create(
        organization=organization,
        order=order,
        provider=Payment.Provider.SANDBOX,
        status=Payment.Status.SUCCEEDED,
        amount=order.grand_total,
        currency_code=order.currency_code,
        provider_reference=_provider_reference(),
        idempotency_key=key,
    )
    order.status = CONFIRMED
    order.save(update_fields=["status", "updated_at"])

    log_action(
        organization=organization,
        actor=actor,
        action="payment.succeeded",
        resource_type="payment",
        resource_id=payment.id,
        metadata={
            "order_number": order.order_number,
            "amount": str(payment.amount),
            "provider": payment.provider,
            "provider_reference": payment.provider_reference,
        },
        ip_address=ip_address,
    )
    log_action(
        organization=organization,
        actor=actor,
        action="order.status_changed",
        resource_type="order",
        resource_id=order.id,
        metadata={
            "order_number": order.order_number,
            "from": previous_status,
            "to": CONFIRMED,
            "via": "sandbox_payment",
        },
        ip_address=ip_address,
    )
    notify_order_event(
        order=order,
        notification_type=Notification.Type.ORDER_CONFIRMED,
        title=f"Order {order.order_number} confirmed",
        message=(
            f"Sandbox payment of {order.currency_code} {order.grand_total} succeeded for "
            f"{order.order_number}."
        ),
    )
    return payment, True


@transaction.atomic
def fail_payment(
    *,
    organization,
    order_id,
    actor,
    idempotency_key: str | None,
    reason: str = "",
    ip_address=None,
) -> tuple[Payment, bool]:
    """Record a simulated failed payment attempt. Reserved stock stays held."""
    key = _validate_key(idempotency_key)
    order = lock_order(organization=organization, order_id=order_id)

    existing = Payment.objects.filter(
        organization=organization, provider=Payment.Provider.SANDBOX, idempotency_key=key
    ).first()
    if existing is not None:
        if existing.order_id != order.id:
            raise ConflictError("This idempotency key was already used for a different order.")
        return existing, False

    if order.status in PAID_STATUSES:
        raise ConflictError("Paid orders cannot record a failed payment.")
    if order.status == CANCELLED:
        raise ConflictError("Cancelled orders cannot record a payment attempt.")
    if order.status not in (PENDING_PAYMENT, PAYMENT_FAILED):
        raise ConflictError(f"Orders in status {order.status} cannot record a payment attempt.")

    payment = Payment.objects.create(
        organization=organization,
        order=order,
        provider=Payment.Provider.SANDBOX,
        status=Payment.Status.FAILED,
        amount=order.grand_total,
        currency_code=order.currency_code,
        provider_reference=_provider_reference(),
        idempotency_key=key,
        failure_reason=(reason or "Simulated payment failure")[:255],
    )
    if order.status == PENDING_PAYMENT:
        order.status = PAYMENT_FAILED
        order.save(update_fields=["status", "updated_at"])
        log_action(
            organization=organization,
            actor=actor,
            action="order.status_changed",
            resource_type="order",
            resource_id=order.id,
            metadata={
                "order_number": order.order_number,
                "from": PENDING_PAYMENT,
                "to": PAYMENT_FAILED,
                "via": "sandbox_payment",
            },
            ip_address=ip_address,
        )
    log_action(
        organization=organization,
        actor=actor,
        action="payment.failed",
        resource_type="payment",
        resource_id=payment.id,
        metadata={
            "order_number": order.order_number,
            "amount": str(payment.amount),
            "provider": payment.provider,
            "failure_reason": payment.failure_reason,
        },
        ip_address=ip_address,
    )
    notify_order_event(
        order=order,
        notification_type=Notification.Type.PAYMENT_FAILED,
        title=f"Payment failed for {order.order_number}",
        message=(
            f"Sandbox payment failed for {order.order_number}. "
            "The stock reservation is still held. Retry the payment or cancel the order."
        ),
    )
    return payment, True
