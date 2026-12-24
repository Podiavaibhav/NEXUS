from django.db import models
from django.db.models import Q

from apps.common.models import TimeStampedModel


class Payment(TimeStampedModel):
    class Provider(models.TextChoices):
        SANDBOX = "SANDBOX", "Sandbox"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        SUCCEEDED = "SUCCEEDED", "Succeeded"
        FAILED = "FAILED", "Failed"

    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.CASCADE, related_name="payments"
    )
    order = models.ForeignKey("orders.Order", on_delete=models.PROTECT, related_name="payments")
    provider = models.CharField(max_length=24, choices=Provider.choices, default=Provider.SANDBOX)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PENDING)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    currency_code = models.CharField(max_length=3, default="INR")
    provider_reference = models.CharField(max_length=64, blank=True)
    idempotency_key = models.CharField(max_length=100)
    failure_reason = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "provider", "idempotency_key"],
                name="unique_payment_idempotency_key",
            ),
            models.UniqueConstraint(
                fields=["order"],
                condition=Q(status="SUCCEEDED"),
                name="one_successful_payment_per_order",
            ),
            models.CheckConstraint(condition=Q(amount__gte=0), name="payment_amount_non_negative"),
        ]
        indexes = [
            models.Index(fields=["organization", "created_at"], name="payment_org_created_idx"),
            models.Index(fields=["organization", "status"], name="payment_org_status_idx"),
        ]

    def __str__(self):
        return f"{self.provider}:{self.status}:{self.provider_reference}"
