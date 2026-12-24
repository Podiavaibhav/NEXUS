import django_filters
from django.db.models import Count
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from apps.common.http import client_ip
from apps.common.roles import ALL_ROLES
from apps.common.viewsets import OrgScopedMixin
from apps.payments import services as payment_services
from apps.payments.serializers import PaymentSerializer

from . import services
from .models import Order
from .serializers import (
    CancelOrderSerializer,
    FailPaymentSerializer,
    OrderCreateSerializer,
    OrderListSerializer,
    OrderSerializer,
)


class OrderFilter(django_filters.FilterSet):
    status = django_filters.CharFilter(field_name="status")
    customer = django_filters.UUIDFilter(field_name="customer_id")
    warehouse = django_filters.UUIDFilter(field_name="warehouse_id")
    created_after = django_filters.IsoDateTimeFilter(field_name="created_at", lookup_expr="gte")
    created_before = django_filters.IsoDateTimeFilter(field_name="created_at", lookup_expr="lte")

    class Meta:
        model = Order
        fields = ["status", "customer", "warehouse", "created_after", "created_before"]


class OrderViewSet(
    OrgScopedMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    GenericViewSet,
):
    queryset = Order.objects.select_related("customer", "warehouse", "created_by").prefetch_related(
        "items__product", "payments"
    )
    required_roles = ALL_ROLES
    filterset_class = OrderFilter
    search_fields = ["order_number", "customer__name", "customer__email"]
    ordering_fields = ["created_at", "grand_total", "status", "order_number"]
    ordering = ["-created_at"]

    def get_queryset(self):
        qs = super().get_queryset()
        if self.action == "list":
            qs = qs.annotate(item_count_annotated=Count("items"))
        return qs

    def get_serializer_class(self):
        if self.action == "list":
            return OrderListSerializer
        if self.action == "create":
            return OrderCreateSerializer
        return OrderSerializer

    def _fresh_order(self, order_id):
        return (
            Order.objects.select_related("customer", "warehouse", "created_by")
            .prefetch_related("items__product", "payments")
            .get(id=order_id)
        )

    @extend_schema(request=OrderCreateSerializer, responses={201: OrderSerializer}, tags=["orders"])
    def create(self, request, *args, **kwargs):
        serializer = OrderCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        order = services.create_order(
            organization=self.get_organization(),
            actor=request.user,
            customer_id=data["customer"],
            warehouse_id=data["warehouse"],
            items=data["items"],
            notes=data.get("notes", ""),
            ip_address=client_ip(request),
        )
        output = OrderSerializer(self._fresh_order(order.id), context=self.get_serializer_context())
        return Response(output.data, status=status.HTTP_201_CREATED)

    @extend_schema(responses={200: OrderListSerializer(many=True)}, tags=["orders"])
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(responses={200: OrderSerializer}, tags=["orders"])
    def retrieve(self, request, *args, **kwargs):
        return super().retrieve(request, *args, **kwargs)

    def _payment_response(self, order_id, payment, created):
        order = self._fresh_order(order_id)
        return Response(
            {
                "order": OrderSerializer(order, context=self.get_serializer_context()).data,
                "payment": PaymentSerializer(payment, context=self.get_serializer_context()).data,
                "created": created,
            },
            status=status.HTTP_200_OK,
        )

    @extend_schema(request=None, responses={200: dict}, tags=["orders"])
    @action(detail=True, methods=["post"], url_path="confirm-payment")
    def confirm_payment(self, request, pk=None):
        order = self.get_object()
        payment, created = payment_services.confirm_payment(
            organization=self.get_organization(),
            order_id=order.id,
            actor=request.user,
            idempotency_key=request.headers.get("Idempotency-Key"),
            ip_address=client_ip(request),
        )
        return self._payment_response(order.id, payment, created)

    @extend_schema(request=FailPaymentSerializer, responses={200: dict}, tags=["orders"])
    @action(detail=True, methods=["post"], url_path="fail-payment")
    def fail_payment(self, request, pk=None):
        order = self.get_object()
        serializer = FailPaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment, created = payment_services.fail_payment(
            organization=self.get_organization(),
            order_id=order.id,
            actor=request.user,
            idempotency_key=request.headers.get("Idempotency-Key"),
            reason=serializer.validated_data["reason"],
            ip_address=client_ip(request),
        )
        return self._payment_response(order.id, payment, created)

    @extend_schema(request=None, responses={200: OrderSerializer}, tags=["orders"])
    @action(detail=True, methods=["post"], url_path="start-processing")
    def start_processing(self, request, pk=None):
        order = self.get_object()
        order = services.start_processing(
            organization=self.get_organization(),
            order_id=order.id,
            actor=request.user,
            ip_address=client_ip(request),
        )
        return Response(
            OrderSerializer(self._fresh_order(order.id), context=self.get_serializer_context()).data
        )

    @extend_schema(request=None, responses={200: OrderSerializer}, tags=["orders"])
    @action(detail=True, methods=["post"], url_path="ship")
    def ship(self, request, pk=None):
        order = self.get_object()
        order = services.ship_order(
            organization=self.get_organization(),
            order_id=order.id,
            actor=request.user,
            ip_address=client_ip(request),
        )
        return Response(
            OrderSerializer(self._fresh_order(order.id), context=self.get_serializer_context()).data
        )

    @extend_schema(request=None, responses={200: OrderSerializer}, tags=["orders"])
    @action(detail=True, methods=["post"], url_path="deliver")
    def deliver(self, request, pk=None):
        order = self.get_object()
        order = services.deliver_order(
            organization=self.get_organization(),
            order_id=order.id,
            actor=request.user,
            ip_address=client_ip(request),
        )
        return Response(
            OrderSerializer(self._fresh_order(order.id), context=self.get_serializer_context()).data
        )

    @extend_schema(request=CancelOrderSerializer, responses={200: OrderSerializer}, tags=["orders"])
    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        order = self.get_object()
        serializer = CancelOrderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = services.cancel_order(
            organization=self.get_organization(),
            order_id=order.id,
            actor=request.user,
            reason=serializer.validated_data["reason"],
            ip_address=client_ip(request),
        )
        return Response(
            OrderSerializer(self._fresh_order(order.id), context=self.get_serializer_context()).data
        )
