import django_filters

from apps.common.roles import ADMIN_ROLES
from apps.common.viewsets import OrgScopedReadOnlyViewSet

from .models import AuditLog
from .serializers import AuditLogSerializer


class AuditLogFilter(django_filters.FilterSet):
    created_after = django_filters.IsoDateTimeFilter(field_name="created_at", lookup_expr="gte")
    created_before = django_filters.IsoDateTimeFilter(field_name="created_at", lookup_expr="lte")
    resource_id = django_filters.UUIDFilter(field_name="resource_id")

    class Meta:
        model = AuditLog
        fields = [
            "action",
            "resource_type",
            "resource_id",
            "actor",
            "created_after",
            "created_before",
        ]


class AuditLogViewSet(OrgScopedReadOnlyViewSet):
    queryset = AuditLog.objects.select_related("actor").all()
    serializer_class = AuditLogSerializer
    required_roles = ADMIN_ROLES
    filterset_class = AuditLogFilter
    search_fields = ["action", "resource_type", "actor__email", "actor__display_name"]
    ordering_fields = ["created_at", "action"]
    ordering = ["-created_at"]
