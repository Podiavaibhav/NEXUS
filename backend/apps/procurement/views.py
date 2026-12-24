import django_filters
from django.db.models import Count
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from apps.common.http import client_ip
from apps.common.roles import MANAGEMENT_ROLES
from apps.common.viewsets import OrgScopedMixin

from . import services
from .models import GoodsReceipt, PurchaseOrder
from .serializers import (
    GoodsReceiptSerializer,
    PurchaseOrderCreateSerializer,
    PurchaseOrderListSerializer,
    PurchaseOrderSerializer,
    ReceiveGoodsSerializer,
)


class PurchaseOrderFilter(django_filters.FilterSet):
    status = django_filters.CharFilter(field_name="status")
    supplier = django_filters.UUIDFilter(field_name="supplier_id")
    warehouse = django_filters.UUIDFilter(field_name="warehouse_id")

    class Meta:
        model = PurchaseOrder
        fields = ["status", "supplier", "warehouse"]


class PurchaseOrderViewSet(
    OrgScopedMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    GenericViewSet,
):
    queryset = PurchaseOrder.objects.select_related(
        "supplier", "warehouse", "created_by"
    ).prefetch_related("items__product")
    required_roles = MANAGEMENT_ROLES
    filter_backends = [
        django_filters.rest_framework.DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]
    filterset_class = PurchaseOrderFilter
    search_fields = ["purchase_order_number", "supplier__name"]
    ordering_fields = ["created_at", "expected_delivery_date", "subtotal", "status"]
    ordering = ["-created_at"]

    def get_queryset(self):
        qs = super().get_queryset()
        if self.action == "list":
            qs = qs.annotate(item_count_annotated=Count("items"))
        return qs

    def get_serializer_class(self):
        if self.action == "list":
            return PurchaseOrderListSerializer
        if self.action in ("create", "partial_update", "update"):
            return PurchaseOrderCreateSerializer
        return PurchaseOrderSerializer

    def _fresh(self, purchase_order_id):
        return (
            PurchaseOrder.objects.select_related("supplier", "warehouse", "created_by")
            .prefetch_related("items__product")
            .get(id=purchase_order_id)
        )

    @extend_schema(
        request=PurchaseOrderCreateSerializer,
        responses={201: PurchaseOrderSerializer},
        tags=["procurement"],
    )
    def create(self, request, *args, **kwargs):
        serializer = PurchaseOrderCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        purchase_order = services.create_purchase_order(
            organization=self.get_organization(),
            actor=request.user,
            supplier_id=data["supplier"],
            warehouse_id=data["warehouse"],
            items=data["items"],
            expected_delivery_date=data.get("expected_delivery_date"),
            notes=data.get("notes", ""),
            ip_address=client_ip(request),
        )
        return Response(
            PurchaseOrderSerializer(
                self._fresh(purchase_order.id), context=self.get_serializer_context()
            ).data,
            status=status.HTTP_201_CREATED,
        )

    @extend_schema(
        request=PurchaseOrderCreateSerializer,
        responses={200: PurchaseOrderSerializer},
        tags=["procurement"],
    )
    def partial_update(self, request, *args, **kwargs):
        purchase_order = self.get_object()
        serializer = PurchaseOrderCreateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        purchase_order = services.update_purchase_order(
            organization=self.get_organization(),
            actor=request.user,
            purchase_order_id=purchase_order.id,
            data=serializer.validated_data,
            ip_address=client_ip(request),
        )
        return Response(
            PurchaseOrderSerializer(
                self._fresh(purchase_order.id), context=self.get_serializer_context()
            ).data
        )

    @extend_schema(request=None, responses={200: PurchaseOrderSerializer}, tags=["procurement"])
    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        purchase_order = self.get_object()
        purchase_order = services.submit_purchase_order(
            organization=self.get_organization(),
            actor=request.user,
            purchase_order_id=purchase_order.id,
            ip_address=client_ip(request),
        )
        return Response(
            PurchaseOrderSerializer(
                self._fresh(purchase_order.id), context=self.get_serializer_context()
            ).data
        )

    @extend_schema(request=None, responses={200: PurchaseOrderSerializer}, tags=["procurement"])
    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        purchase_order = self.get_object()
        purchase_order = services.cancel_purchase_order(
            organization=self.get_organization(),
            actor=request.user,
            purchase_order_id=purchase_order.id,
            ip_address=client_ip(request),
        )
        return Response(
            PurchaseOrderSerializer(
                self._fresh(purchase_order.id), context=self.get_serializer_context()
            ).data
        )

    @extend_schema(request=ReceiveGoodsSerializer, responses={201: dict}, tags=["procurement"])
    @action(detail=True, methods=["post"])
    def receive(self, request, pk=None):
        purchase_order = self.get_object()
        serializer = ReceiveGoodsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        receipt, created = services.receive_goods(
            organization=self.get_organization(),
            actor=request.user,
            purchase_order_id=purchase_order.id,
            idempotency_key=request.headers.get("Idempotency-Key"),
            lines=serializer.validated_data["lines"],
            notes=serializer.validated_data.get("notes", ""),
            ip_address=client_ip(request),
        )
        receipt = (
            GoodsReceipt.objects.select_related("received_by")
            .prefetch_related("items__product")
            .get(id=receipt.id)
        )
        return Response(
            {
                "receipt": GoodsReceiptSerializer(
                    receipt, context=self.get_serializer_context()
                ).data,
                "purchase_order": PurchaseOrderSerializer(
                    self._fresh(purchase_order.id), context=self.get_serializer_context()
                ).data,
                "created": created,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @extend_schema(responses={200: GoodsReceiptSerializer(many=True)}, tags=["procurement"])
    @action(detail=True, methods=["get"])
    def receipts(self, request, pk=None):
        purchase_order = self.get_object()
        receipts = (
            GoodsReceipt.objects.filter(
                organization=self.get_organization(), purchase_order=purchase_order
            )
            .select_related("received_by")
            .prefetch_related("items__product")
            .order_by("-received_at")
        )
        page = self.paginate_queryset(receipts)
        serializer = GoodsReceiptSerializer(page, many=True, context=self.get_serializer_context())
        return self.get_paginated_response(serializer.data)
