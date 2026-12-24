from datetime import timedelta

from celery import shared_task
from django.utils import timezone

from apps.procurement.models import PurchaseOrder

from .models import Notification
from .services import manager_users, notify_users


@shared_task
def purchase_order_due_reminders():
    """Notify managers about ordered purchase orders that are due within 2 days.

    Idempotent: one reminder per purchase order and day.
    """
    today = timezone.localdate()
    horizon = today + timedelta(days=2)
    orders = (
        PurchaseOrder.objects.select_related("organization", "warehouse")
        .filter(
            status__in=[PurchaseOrder.Status.ORDERED, PurchaseOrder.Status.PARTIALLY_RECEIVED],
            expected_delivery_date__isnull=False,
            expected_delivery_date__lte=horizon,
        )
        .distinct()
    )
    count = 0
    for order in orders:
        created = notify_users(
            organization=order.organization,
            users=manager_users(order.organization),
            notification_type=Notification.Type.PURCHASE_ORDER_DUE,
            title=f"Purchase order due: {order.purchase_order_number}",
            message=(
                f"{order.purchase_order_number} for {order.warehouse.name} is expected on "
                f"{order.expected_delivery_date:%Y-%m-%d}."
            ),
            related_resource_type="purchase_order",
            related_resource_id=order.id,
            dedupe_key=f"po-due:{order.id}:{today.isoformat()}",
        )
        count += len(created)
    return count
