from types import SimpleNamespace

from rest_framework import serializers

from apps.catalog.serializers import ProductSummarySerializer
from apps.payments.serializers import PaymentSerializer
from apps.warehouses.serializers import WarehouseSummarySerializer

from .models import Order, OrderItem
from .services import ALLOWED_TRANSITIONS, CANCELLABLE_STATUSES, CANCELLED


class CustomerSummarySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    email = serializers.EmailField()
    phone = serializers.CharField()


class OrderItemSerializer(serializers.ModelSerializer):
    product = ProductSummarySerializer(read_only=True)

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product",
            "sku_snapshot",
            "name_snapshot",
            "unit_price_snapshot",
            "quantity",
            "line_subtotal",
        ]
        read_only_fields = fields


class OrderListSerializer(serializers.ModelSerializer):
    customer = serializers.SerializerMethodField()
    warehouse = WarehouseSummarySerializer(read_only=True)
    item_count = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer",
            "warehouse",
            "status",
            "currency_code",
            "grand_total",
            "item_count",
            "created_at",
        ]
        read_only_fields = fields

    def get_customer(self, obj):
        customer = obj.customer
        return {"id": str(customer.id), "name": customer.name, "email": customer.email}

    def get_item_count(self, obj):
        annotated = getattr(obj, "item_count_annotated", None)
        if annotated is not None:
            return annotated
        return obj.items.count()


class OrderSerializer(serializers.ModelSerializer):
    customer = CustomerSummarySerializer(read_only=True)
    warehouse = WarehouseSummarySerializer(read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)
    payments = PaymentSerializer(many=True, read_only=True)
    created_by_name = serializers.CharField(
        source="created_by.display_name", read_only=True, default=None
    )
    allowed_transitions = serializers.SerializerMethodField()
    is_cancellable = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer",
            "warehouse",
            "status",
            "currency_code",
            "subtotal",
            "discount_total",
            "tax_total",
            "grand_total",
            "notes",
            "created_by",
            "created_by_name",
            "items",
            "payments",
            "allowed_transitions",
            "is_cancellable",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_allowed_transitions(self, obj):
        return sorted(ALLOWED_TRANSITIONS.get(obj.status, set()))

    def get_is_cancellable(self, obj):
        return obj.status in CANCELLABLE_STATUSES


class OrderCreateItemSerializer(serializers.Serializer):
    product = serializers.UUIDField()
    quantity = serializers.IntegerField(min_value=1, max_value=1_000_000)


class OrderCreateSerializer(serializers.Serializer):
    customer = serializers.UUIDField()
    warehouse = serializers.UUIDField()
    items = OrderCreateItemSerializer(many=True, allow_empty=False)
    notes = serializers.CharField(required=False, allow_blank=True, max_length=2000, default="")


class FailPaymentSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True, max_length=255, default="")


class CancelOrderSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True, max_length=255, default="")


class PaymentActionResponseSerializer(serializers.Serializer):
    order = OrderSerializer()
    payment = PaymentSerializer()
    created = serializers.BooleanField()


_ = (SimpleNamespace, CANCELLED)
