from decimal import Decimal

from rest_framework import serializers

from apps.catalog.serializers import ProductSummarySerializer
from apps.suppliers.serializers import SupplierSummarySerializer
from apps.warehouses.serializers import WarehouseSummarySerializer

from .models import GoodsReceipt, GoodsReceiptItem, PurchaseOrder, PurchaseOrderItem


class PurchaseOrderItemInputSerializer(serializers.Serializer):
    product = serializers.UUIDField()
    quantity = serializers.IntegerField(min_value=1, max_value=1_000_000)
    unit_cost = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0"), required=False, allow_null=True
    )


class PurchaseOrderCreateSerializer(serializers.Serializer):
    supplier = serializers.UUIDField()
    warehouse = serializers.UUIDField()
    items = PurchaseOrderItemInputSerializer(many=True, allow_empty=False, required=False)
    expected_delivery_date = serializers.DateField(required=False, allow_null=True)
    notes = serializers.CharField(required=False, allow_blank=True, max_length=2000, default="")


class PurchaseOrderItemSerializer(serializers.ModelSerializer):
    product = ProductSummarySerializer(read_only=True)
    quantity_outstanding = serializers.IntegerField(read_only=True)
    line_total = serializers.SerializerMethodField()

    class Meta:
        model = PurchaseOrderItem
        fields = [
            "id",
            "product",
            "quantity_ordered",
            "quantity_received",
            "quantity_outstanding",
            "unit_cost_snapshot",
            "line_total",
        ]
        read_only_fields = fields

    def get_line_total(self, obj):
        return str(obj.unit_cost_snapshot * obj.quantity_ordered)


class PurchaseOrderListSerializer(serializers.ModelSerializer):
    supplier = serializers.SerializerMethodField()
    warehouse = WarehouseSummarySerializer(read_only=True)
    item_count = serializers.SerializerMethodField()

    class Meta:
        model = PurchaseOrder
        fields = [
            "id",
            "purchase_order_number",
            "supplier",
            "warehouse",
            "status",
            "expected_delivery_date",
            "subtotal",
            "item_count",
            "created_at",
        ]
        read_only_fields = fields

    def get_supplier(self, obj):
        return {"id": str(obj.supplier_id), "name": obj.supplier.name}

    def get_item_count(self, obj):
        annotated = getattr(obj, "item_count_annotated", None)
        if annotated is not None:
            return annotated
        return obj.items.count()


class PurchaseOrderSerializer(serializers.ModelSerializer):
    supplier = SupplierSummarySerializer(read_only=True)
    warehouse = WarehouseSummarySerializer(read_only=True)
    items = PurchaseOrderItemSerializer(many=True, read_only=True)
    created_by_name = serializers.CharField(
        source="created_by.display_name", read_only=True, default=None
    )

    class Meta:
        model = PurchaseOrder
        fields = [
            "id",
            "purchase_order_number",
            "supplier",
            "warehouse",
            "status",
            "expected_delivery_date",
            "subtotal",
            "notes",
            "created_by",
            "created_by_name",
            "items",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class ReceiveLineSerializer(serializers.Serializer):
    item = serializers.UUIDField()
    quantity = serializers.IntegerField(min_value=0, max_value=1_000_000)


class ReceiveGoodsSerializer(serializers.Serializer):
    lines = ReceiveLineSerializer(many=True, allow_empty=False)
    notes = serializers.CharField(required=False, allow_blank=True, max_length=500, default="")


class GoodsReceiptItemSerializer(serializers.ModelSerializer):
    product = ProductSummarySerializer(read_only=True)

    class Meta:
        model = GoodsReceiptItem
        fields = ["id", "product", "quantity", "unit_cost_snapshot"]
        read_only_fields = fields


class GoodsReceiptSerializer(serializers.ModelSerializer):
    items = GoodsReceiptItemSerializer(many=True, read_only=True)
    received_by_name = serializers.CharField(
        source="received_by.display_name", read_only=True, default=None
    )

    class Meta:
        model = GoodsReceipt
        fields = [
            "id",
            "purchase_order",
            "idempotency_key",
            "notes",
            "received_by_name",
            "received_at",
            "items",
        ]
        read_only_fields = fields
