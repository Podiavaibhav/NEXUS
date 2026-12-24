import logging

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.common.roles import MANAGEMENT_ROLES

from .models import Notification

logger = logging.getLogger(__name__)


def notify_users(
    *,
    organization,
    users,
    notification_type: str,
    title: str,
    message: str,
    related_resource_type: str = "",
    related_resource_id=None,
    dedupe_key: str = "",
):
    created = []
    user_ids = {user.id for user in users if user is not None}
    for user_id in user_ids:
        try:
            with transaction.atomic():
                notification = Notification.objects.create(
                    organization=organization,
                    recipient_id=user_id,
                    type=notification_type,
                    title=title,
                    message=message,
                    related_resource_type=related_resource_type,
                    related_resource_id=related_resource_id,
                    dedupe_key=dedupe_key,
                )
                created.append(notification)
        except IntegrityError:
            # A notification with the same dedupe key already exists for this recipient.
            continue
    return created


def manager_users(organization):
    User = get_user_model()
    return list(
        User.objects.filter(
            memberships__organization=organization,
            memberships__status="active",
            memberships__role__in=MANAGEMENT_ROLES,
            is_active=True,
        ).distinct()
    )


def notify_low_stock(*, organization, balance, product, warehouse):
    """Create a low-stock alert for managers, at most once per balance per day."""
    if not product.is_active:
        return []
    available = balance.on_hand_quantity - balance.reserved_quantity
    if available > product.reorder_level:
        return []
    dedupe_key = f"low-stock:{balance.id}:{timezone.localdate().isoformat()}"
    return notify_users(
        organization=organization,
        users=manager_users(organization),
        notification_type=Notification.Type.LOW_STOCK,
        title=f"Low stock: {product.name}",
        message=(
            f"{product.name} ({product.sku}) in {warehouse.name} has {available} available units. "
            f"The reorder level is {product.reorder_level}."
        ),
        related_resource_type="inventory_balance",
        related_resource_id=balance.id,
        dedupe_key=dedupe_key,
    )


def notify_order_event(*, order, notification_type: str, title: str, message: str):
    users = []
    if order.created_by_id:
        User = get_user_model()
        user = User.objects.filter(id=order.created_by_id, is_active=True).first()
        if user:
            users.append(user)
    return notify_users(
        organization=order.organization,
        users=users,
        notification_type=notification_type,
        title=title,
        message=message,
        related_resource_type="order",
        related_resource_id=order.id,
    )


def notify_purchase_order_received(*, purchase_order, receipt):
    users = manager_users(purchase_order.organization)
    return notify_users(
        organization=purchase_order.organization,
        users=users,
        notification_type=Notification.Type.PURCHASE_ORDER_RECEIVED,
        title=f"Goods received for {purchase_order.purchase_order_number}",
        message=(
            f"Goods were received into {purchase_order.warehouse.name} for "
            f"{purchase_order.purchase_order_number}. Status: {purchase_order.status}."
        ),
        related_resource_type="purchase_order",
        related_resource_id=purchase_order.id,
        dedupe_key=f"po-received:{receipt.id}",
    )
