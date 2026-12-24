import django_filters
from django.db.models import Q
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.common.roles import ALL_ROLES
from apps.common.viewsets import OrgScopedReadOnlyViewSet

from .models import Notification
from .serializers import NotificationSerializer


class NotificationFilter(django_filters.FilterSet):
    is_read = django_filters.BooleanFilter(method="filter_is_read")
    type = django_filters.CharFilter(field_name="type")

    class Meta:
        model = Notification
        fields = ["type", "is_read"]

    def filter_is_read(self, queryset, name, value):
        if value is True:
            return queryset.filter(read_at__isnull=False)
        if value is False:
            return queryset.filter(read_at__isnull=True)
        return queryset


class NotificationViewSet(OrgScopedReadOnlyViewSet):
    queryset = Notification.objects.all()
    serializer_class = NotificationSerializer
    required_roles = ALL_ROLES
    filterset_class = NotificationFilter
    ordering_fields = ["created_at"]
    ordering = ["-created_at"]

    def get_queryset(self):
        return (
            super()
            .get_queryset()
            .filter(Q(recipient=self.request.user))
            .select_related("recipient")
        )

    @extend_schema(request=None, responses={200: NotificationSerializer}, tags=["notifications"])
    @action(detail=True, methods=["post"], url_path="read")
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        if notification.read_at is None:
            notification.read_at = timezone.now()
            notification.save(update_fields=["read_at"])
        return Response(self.get_serializer(notification).data)

    @extend_schema(request=None, responses={200: dict}, tags=["notifications"])
    @action(detail=False, methods=["post"], url_path="read-all")
    def read_all(self, request):
        updated = self.get_queryset().filter(read_at__isnull=True).update(read_at=timezone.now())
        return Response({"updated": updated})
