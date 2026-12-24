from rest_framework import serializers

from apps.catalog.models import Product
from apps.catalog.serializers import ProductSummarySerializer
from apps.warehouses.models import Warehouse
from apps.warehouses.serializers import WarehouseSummarySerializer

from .models import InventoryBalance, InventoryMovement


class InventoryBalanceSerializer(serializers.ModelSerializer):
    warehouse = WarehouseSummarySerializer(read_only=True)
    product = ProductSummarySerializer(read_only=True)
    available_quantity = serializers.SerializerMethodField()

    class Meta:
        model = InventoryBalance
        fields = [
            "id",
            "warehouse",
            "product",
            "on_hand_quantity",
            "reserved_quantity",
            "available_quantity",
            "updated_at",
        ]
        read_only_fields = fields

    def get_available_quantity(self, obj) -> int:
        return obj.on_hand_quantity - obj.reserved_quantity


class InventoryMovementSerializer(serializers.ModelSerializer):
    warehouse = WarehouseSummarySerializer(read_only=True)
    product = ProductSummarySerializer(read_only=True)
    performed_by_name = serializers.CharField(
        source="performed_by.display_name", read_only=True, default=None
    )

    class Meta:
        model = InventoryMovement
        fields = [
            "id",
            "warehouse",
            "product",
            "movement_type",
            "on_hand_delta",
            "reserved_delta",
            "reference_type",
            "reference_id",
            "reason",
            "performed_by",
            "performed_by_name",
            "created_at",
        ]
        read_only_fields = fields


class StockAdjustmentSerializer(serializers.Serializer):
    warehouse = serializers.UUIDField()
    product = serializers.UUIDField()
    movement_type = serializers.ChoiceField(
        choices=[
            InventoryMovement.Type.OPENING,
            InventoryMovement.Type.ADJUSTMENT_IN,
            InventoryMovement.Type.ADJUSTMENT_OUT,
        ]
    )
    quantity = serializers.IntegerField(min_value=1, max_value=1_000_000_000)
    reason = serializers.CharField(max_length=255, min_length=3)

    def validate(self, attrs):
        organization = self.context["organization"]
        warehouse = Warehouse.objects.filter(
            id=attrs["warehouse"], organization=organization
        ).first()
        if warehouse is None:
            raise serializers.ValidationError(
                {"warehouse": "Warehouse not found in this organization."}
            )
        product = Product.objects.filter(id=attrs["product"], organization=organization).first()
        if product is None:
            raise serializers.ValidationError(
                {"product": "Product not found in this organization."}
            )
        attrs["warehouse_obj"] = warehouse
        attrs["product_obj"] = product
        return attrs
