import django_filters

from apps.common.roles import ALL_ROLES
from apps.common.viewsets import OrgScopedReadOnlyViewSet

from .models import Payment
from .serializers import PaymentSerializer


class PaymentFilter(django_filters.FilterSet):
    order = django_filters.UUIDFilter(field_name="order_id")
    status = django_filters.CharFilter(field_name="status")
    created_after = django_filters.IsoDateTimeFilter(field_name="created_at", lookup_expr="gte")
    created_before = django_filters.IsoDateTimeFilter(field_name="created_at", lookup_expr="lte")

    class Meta:
        model = Payment
        fields = ["order", "status", "created_after", "created_before"]


class PaymentViewSet(OrgScopedReadOnlyViewSet):
    queryset = Payment.objects.select_related("order").all()
    serializer_class = PaymentSerializer
    required_roles = ALL_ROLES
    filterset_class = PaymentFilter
    ordering_fields = ["created_at", "amount"]
    ordering = ["-created_at"]
