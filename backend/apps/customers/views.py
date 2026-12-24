from django.db.models import Count
from drf_spectacular.utils import extend_schema
from rest_framework.decorators import action

from apps.common.roles import ALL_ROLES, MANAGEMENT_ROLES
from apps.common.viewsets import OrgScopedModelViewSet

from .models import Customer
from .serializers import CustomerSerializer


class CustomerViewSet(OrgScopedModelViewSet):
    queryset = Customer.objects.all()
    serializer_class = CustomerSerializer
    filterset_fields = []
    search_fields = ["name", "email", "phone"]
    ordering_fields = ["name", "created_at"]
    ordering = ["name"]

    def get_required_roles(self):
        if self.action in ("list", "retrieve", "orders"):
            return ALL_ROLES
        return MANAGEMENT_ROLES

    def get_queryset(self):
        qs = super().get_queryset()
        if self.action == "list":
            qs = qs.annotate(orders_count_annotated=Count("orders"))
        return qs.prefetch_related("addresses")

    @extend_schema(responses={200: dict}, tags=["customers"])
    @action(detail=True, methods=["get"])
    def orders(self, request, pk=None):
        from apps.orders.models import Order
        from apps.orders.serializers import OrderListSerializer

        customer = self.get_object()
        queryset = (
            Order.objects.filter(organization=customer.organization, customer=customer)
            .select_related("customer", "warehouse")
            .order_by("-created_at")
        )
        page = self.paginate_queryset(queryset)
        serializer = OrderListSerializer(page, many=True)
        return self.get_paginated_response(serializer.data)
