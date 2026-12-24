from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import F, Q

from apps.common.models import TimeStampedModel, UUIDModel


class Order(TimeStampedModel):
    class Status(models.TextChoices):
        PENDING_PAYMENT = "PENDING_PAYMENT", "Pending payment"
        PAYMENT_FAILED = "PAYMENT_FAILED", "Payment failed"
        CONFIRMED = "CONFIRMED", "Confirmed"
        PROCESSING = "PROCESSING", "Processing"
        SHIPPED = "SHIPPED", "Shipped"
        DELIVERED = "DELIVERED", "Delivered"
        CANCELLED = "CANCELLED", "Cancelled"

    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.CASCADE, related_name="orders"
    )
    order_number = models.CharField(max_length=32)
    customer = models.ForeignKey(
        "customers.Customer", on_delete=models.PROTECT, related_name="orders"
    )
    warehouse = models.ForeignKey(
        "warehouses.Warehouse", on_delete=models.PROTECT, related_name="orders"
    )
    status = models.CharField(max_length=24, choices=Status.choices, default=Status.PENDING_PAYMENT)
    currency_code = models.CharField(max_length=3, default="INR")
    subtotal = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    discount_total = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    tax_total = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    grand_total = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    notes = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="orders_created",
    )

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "order_number"], name="unique_order_number_per_org"
            ),
            models.CheckConstraint(
                condition=Q(subtotal__gte=0), name="order_subtotal_non_negative"
            ),
            models.CheckConstraint(
                condition=Q(grand_total__gte=0), name="order_total_non_negative"
            ),
            models.CheckConstraint(
                condition=Q(discount_total__gte=0), name="order_discount_non_negative"
            ),
            models.CheckConstraint(condition=Q(tax_total__gte=0), name="order_tax_non_negative"),
        ]
        indexes = [
            models.Index(fields=["organization", "status"], name="order_org_status_idx"),
            models.Index(fields=["organization", "created_at"], name="order_org_created_idx"),
            models.Index(fields=["organization", "customer"], name="order_org_customer_idx"),
        ]

    def __str__(self):
        return self.order_number


class OrderItem(UUIDModel):
    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.CASCADE, related_name="order_items"
    )
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(
        "catalog.Product", on_delete=models.PROTECT, related_name="order_items"
    )
    sku_snapshot = models.CharField(max_length=64)
    name_snapshot = models.CharField(max_length=200)
    unit_price_snapshot = models.DecimalField(max_digits=14, decimal_places=2)
    quantity = models.PositiveIntegerField()
    line_subtotal = models.DecimalField(max_digits=14, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(quantity__gte=1), name="order_item_quantity_positive"
            ),
            models.CheckConstraint(
                condition=Q(unit_price_snapshot__gte=0), name="order_item_price_non_negative"
            ),
            models.CheckConstraint(
                condition=Q(line_subtotal__gte=0), name="order_item_subtotal_non_negative"
            ),
        ]
        indexes = [
            models.Index(fields=["organization", "product"], name="order_item_org_product_idx")
        ]

    @property
    def line_total(self):
        return self.line_subtotal


class OrderSequence:
    """Documentation-only marker: order numbers come from Organization.next_order_seq."""

    field_name = "next_order_seq"
    prefix = "ORD"


_ = F  # unused placeholder removed
