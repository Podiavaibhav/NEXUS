from django.db import models

from apps.common.models import TimeStampedModel


class Warehouse(TimeStampedModel):
    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.CASCADE, related_name="warehouses"
    )
    name = models.CharField(max_length=160)
    code = models.CharField(max_length=24)
    line1 = models.CharField(max_length=200, blank=True)
    line2 = models.CharField(max_length=200, blank=True)
    city = models.CharField(max_length=100, blank=True)
    state = models.CharField(max_length=100, blank=True)
    postal_code = models.CharField(max_length=20, blank=True)
    country = models.CharField(max_length=100, blank=True, default="India")
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "code"], name="unique_warehouse_code_per_org"
            ),
        ]

    def __str__(self):
        return f"{self.name} ({self.code})"
