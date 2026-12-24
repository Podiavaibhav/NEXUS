import uuid

from django.conf import settings
from django.db import models
from django.db.models import Q


class Notification(models.Model):
    class Type(models.TextChoices):
        LOW_STOCK = "LOW_STOCK", "Low stock"
        ORDER_CONFIRMED = "ORDER_CONFIRMED", "Order confirmed"
        PAYMENT_FAILED = "PAYMENT_FAILED", "Payment failed"
        ORDER_SHIPPED = "ORDER_SHIPPED", "Order shipped"
        ORDER_DELIVERED = "ORDER_DELIVERED", "Order delivered"
        ORDER_CANCELLED = "ORDER_CANCELLED", "Order cancelled"
        PURCHASE_ORDER_RECEIVED = "PURCHASE_ORDER_RECEIVED", "Purchase order received"
        PURCHASE_ORDER_DUE = "PURCHASE_ORDER_DUE", "Purchase order due"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.CASCADE, related_name="notifications"
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    type = models.CharField(max_length=40, choices=Type.choices)
    title = models.CharField(max_length=160)
    message = models.TextField()
    read_at = models.DateTimeField(null=True, blank=True)
    related_resource_type = models.CharField(max_length=60, blank=True)
    related_resource_id = models.UUIDField(null=True, blank=True)
    dedupe_key = models.CharField(max_length=180, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(
                fields=["organization", "recipient", "read_at"], name="notif_org_recipient_idx"
            ),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "recipient", "dedupe_key"],
                condition=~Q(dedupe_key=""),
                name="unique_notification_dedupe",
            ),
        ]

    def __str__(self):
        return f"{self.type}: {self.title}"
