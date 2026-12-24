from decimal import Decimal

from django.db import models
from django.db.models import Q

from apps.common.models import TimeStampedModel, UUIDModel


class Category(UUIDModel):
    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.CASCADE, related_name="categories"
    )
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "slug"], name="unique_category_slug_per_org"
            ),
        ]

    def __str__(self):
        return self.name


class Product(TimeStampedModel):
    organization = models.ForeignKey(
        "organizations.Organization", on_delete=models.CASCADE, related_name="products"
    )
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="products")
    name = models.CharField(max_length=200)
    sku = models.CharField(max_length=64)
    description = models.TextField(blank=True)
    cost_price = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    selling_price = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    reorder_level = models.PositiveIntegerField(default=0)
    image = models.ImageField(upload_to="products/", null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(fields=["organization", "sku"], name="unique_sku_per_org"),
            models.CheckConstraint(
                condition=Q(cost_price__gte=0), name="product_cost_price_non_negative"
            ),
            models.CheckConstraint(
                condition=Q(selling_price__gte=0), name="product_selling_price_non_negative"
            ),
        ]
        indexes = [
            models.Index(fields=["organization", "is_active"], name="product_org_active_idx"),
            models.Index(fields=["organization", "category"], name="product_org_category_idx"),
        ]

    def __str__(self):
        return f"{self.name} ({self.sku})"
