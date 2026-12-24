from decimal import Decimal

from rest_framework import serializers

from apps.common.validators import validate_image_file

from .models import Category, Product
from .services import unique_category_slug


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "slug", "description", "is_active", "created_at"]
        read_only_fields = ["id", "slug", "created_at"]

    def validate_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError("Category name must be at least 2 characters.")
        return value

    def create(self, validated_data):
        # `perform_create` passes the organization into `save()`; pop it so it is not
        # forwarded twice to `objects.create`.
        organization = validated_data.pop("organization", None) or self.context["organization"]
        validated_data["slug"] = unique_category_slug(organization, validated_data["name"])
        return Category.objects.create(organization=organization, **validated_data)

    def update(self, instance, validated_data):
        if "name" in validated_data and validated_data["name"] != instance.name:
            validated_data["slug"] = unique_category_slug(
                instance.organization, validated_data["name"], exclude_id=instance.id
            )
        return super().update(instance, validated_data)


class CategorySummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "slug"]


class ProductSerializer(serializers.ModelSerializer):
    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.all(), write_only=False)
    category_detail = CategorySummarySerializer(source="category", read_only=True)
    cost_price = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal("0"))
    selling_price = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0")
    )

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "sku",
            "description",
            "category",
            "category_detail",
            "cost_price",
            "selling_price",
            "reorder_level",
            "image",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_category(self, value):
        organization = self.context.get("organization")
        if organization is not None and value.organization_id != organization.id:
            raise serializers.ValidationError("Category does not belong to this organization.")
        return value

    def validate_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError("Product name must be at least 2 characters.")
        return value

    def validate_sku(self, value):
        value = value.strip()
        if len(value) < 1 or len(value) > 64:
            raise serializers.ValidationError("SKU must be between 1 and 64 characters.")
        organization = self.context.get("organization")
        if organization is not None:
            qs = Product.objects.filter(organization=organization, sku__iexact=value)
            if self.instance is not None:
                qs = qs.exclude(id=self.instance.id)
            if qs.exists():
                raise serializers.ValidationError("A product with this SKU already exists.")
        return value

    def validate_image(self, value):
        validate_image_file(value)
        return value


class ProductSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = ["id", "name", "sku", "reorder_level", "is_active"]
