from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import F, Q

from apps.common.models import UUIDModel


class InventoryMovement(UUIDModel):
    class Type(models.TextChoices):
        OPENING = "OPENING", "Opening stock"
        ADJUSTMENT_IN = "ADJUSTMENT_IN", "Adjustment in"
        ADJUSTMENT_OUT = "ADJUSTMENT_OUT", "Adjustment out"
        RESERVATION = "RESERVATION", "Stock reservation"
        RESERVATION_RELEASE = "RESERVATION_RELEASE", "Reservation release"
        SALE = "SALE", "Sale"
        PURCHASE_RECEIPT = "PURCHASE_RECEIPT", "Purchase receipt"
        TRANSFER_OUT = "TRANSFER_OUT", "Transfer out"
        TRANSFER_IN = "TRANSFER_IN", "Transfer in"

    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.CASCADE, related_name="inventory_movements"
    )
    warehouse = models.ForeignKey(
        "warehouses.Warehouse", on_delete=models.PROTECT, related_name="inventory_movements"
    )
    product = models.ForeignKey(
        "catalog.Product", on_delete=models.PROTECT, related_name="inventory_movements"
    )
    movement_type = models.CharField(max_length=32, choices=Type.choices)
    on_hand_delta = models.IntegerField(default=0)
    reserved_delta = models.IntegerField(default=0)
    reference_type = models.CharField(max_length=40)
    reference_id = models.UUIDField()
    reason = models.CharField(max_length=255, blank=True)
    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=[
                    "organization",
                    "movement_type",
                    "reference_type",
                    "reference_id",
                    "product",
                    "warehouse",
                ],
                name="unique_movement_reference",
            ),
            models.CheckConstraint(
                condition=~Q(on_hand_delta=0) | ~Q(reserved_delta=0),
                name="movement_has_non_zero_delta",
            ),
        ]
        indexes = [
            models.Index(fields=["organization", "created_at"], name="movement_org_created_idx"),
            models.Index(
                fields=["organization", "warehouse", "product"], name="movement_org_wh_prod_idx"
            ),
        ]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise ValidationError("Inventory movements are immutable.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ValidationError("Inventory movements are immutable and cannot be deleted.")


class InventoryBalance(UUIDModel):
    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.CASCADE, related_name="inventory_balances"
    )
    warehouse = models.ForeignKey(
        "warehouses.Warehouse", on_delete=models.PROTECT, related_name="inventory_balances"
    )
    product = models.ForeignKey(
        "catalog.Product", on_delete=models.PROTECT, related_name="inventory_balances"
    )
    on_hand_quantity = models.PositiveIntegerField(default=0)
    reserved_quantity = models.PositiveIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "warehouse", "product"],
                name="unique_balance_org_warehouse_product",
            ),
            models.CheckConstraint(
                condition=Q(on_hand_quantity__gte=0), name="balance_on_hand_non_negative"
            ),
            models.CheckConstraint(
                condition=Q(reserved_quantity__gte=0), name="balance_reserved_non_negative"
            ),
            models.CheckConstraint(
                condition=Q(reserved_quantity__lte=F("on_hand_quantity")),
                name="balance_reserved_not_above_on_hand",
            ),
        ]
        indexes = [
            models.Index(fields=["organization", "warehouse"], name="balance_org_warehouse_idx"),
            models.Index(fields=["organization", "product"], name="balance_org_product_idx"),
        ]

    @property
    def available_quantity(self) -> int:
        return self.on_hand_quantity - self.reserved_quantity
