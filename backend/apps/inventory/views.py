import django_filters
from django.db.models import F, Q
from drf_spectacular.utils import extend_schema
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.permissions import OrganizationRolePermission
from apps.common.roles import ALL_ROLES, MANAGEMENT_ROLES
from apps.common.tenancy import get_active_organization

from . import services
from .models import InventoryBalance, InventoryMovement
from .serializers import (
    InventoryBalanceSerializer,
    InventoryMovementSerializer,
    StockAdjustmentSerializer,
)


class InventoryBalanceFilter(django_filters.FilterSet):
    warehouse = django_filters.UUIDFilter(field_name="warehouse_id")
    product = django_filters.UUIDFilter(field_name="product_id")
    low_stock = django_filters.BooleanFilter(method="filter_low_stock")

    class Meta:
        model = InventoryBalance
        fields = ["warehouse", "product", "low_stock"]

    def filter_low_stock(self, queryset, name, value):
        # `get_queryset` annotates available_qty (on hand - reserved).
        condition = Q(available_qty__lte=F("product__reorder_level"))
        return queryset.filter(condition) if value else queryset.exclude(condition)


class InventoryBalanceListView(generics.ListAPIView):
    serializer_class = InventoryBalanceSerializer
    permission_classes = [IsAuthenticated, OrganizationRolePermission]
    required_roles = ALL_ROLES
    filterset_class = InventoryBalanceFilter
    search_fields = ["product__name", "product__sku", "warehouse__name", "warehouse__code"]
    ordering_fields = ["on_hand_quantity", "reserved_quantity", "updated_at", "product__name"]
    ordering = ["product__name"]

    def get_organization(self):
        if not hasattr(self, "_nexus_org"):
            self._nexus_org = get_active_organization(self.request)
        return self._nexus_org

    def get_queryset(self):
        return (
            InventoryBalance.objects.filter(organization=self.get_organization())
            .select_related("warehouse", "product")
            .annotate(available_qty=F("on_hand_quantity") - F("reserved_quantity"))
        )


class MovementFilter(django_filters.FilterSet):
    warehouse = django_filters.UUIDFilter(field_name="warehouse_id")
    product = django_filters.UUIDFilter(field_name="product_id")
    movement_type = django_filters.CharFilter(field_name="movement_type")
    reference_type = django_filters.CharFilter(field_name="reference_type")
    reference_id = django_filters.UUIDFilter(field_name="reference_id")
    created_after = django_filters.IsoDateTimeFilter(field_name="created_at", lookup_expr="gte")
    created_before = django_filters.IsoDateTimeFilter(field_name="created_at", lookup_expr="lte")

    class Meta:
        model = InventoryMovement
        fields = [
            "warehouse",
            "product",
            "movement_type",
            "reference_type",
            "reference_id",
            "created_after",
            "created_before",
        ]


class MovementListView(generics.ListAPIView):
    serializer_class = InventoryMovementSerializer
    permission_classes = [IsAuthenticated, OrganizationRolePermission]
    required_roles = ALL_ROLES
    filterset_class = MovementFilter
    search_fields = ["product__name", "product__sku", "reason", "reference_type"]
    ordering_fields = ["created_at"]
    ordering = ["-created_at"]

    def get_organization(self):
        if not hasattr(self, "_nexus_org"):
            self._nexus_org = get_active_organization(self.request)
        return self._nexus_org

    def get_queryset(self):
        return InventoryMovement.objects.filter(
            organization=self.get_organization()
        ).select_related("warehouse", "product", "performed_by")


class StockAdjustmentView(APIView):
    permission_classes = [IsAuthenticated, OrganizationRolePermission]
    required_roles = MANAGEMENT_ROLES

    @extend_schema(request=StockAdjustmentSerializer, responses={201: dict}, tags=["inventory"])
    def post(self, request):
        organization = get_active_organization(request)
        serializer = StockAdjustmentSerializer(
            data=request.data, context={"organization": organization}
        )
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        movement, balance = services.adjust_stock(
            organization=organization,
            warehouse=data["warehouse_obj"],
            product=data["product_obj"],
            movement_type=data["movement_type"],
            quantity=data["quantity"],
            reason=data["reason"],
            actor=request.user,
            idempotency_key=request.headers.get("Idempotency-Key"),
        )
        balance = InventoryBalance.objects.select_related("warehouse", "product").get(id=balance.id)
        return Response(
            {
                "balance": InventoryBalanceSerializer(balance).data,
                "movement": InventoryMovementSerializer(
                    InventoryMovement.objects.select_related(
                        "warehouse", "product", "performed_by"
                    ).get(id=movement.id)
                ).data,
            },
            status=status.HTTP_201_CREATED,
        )
