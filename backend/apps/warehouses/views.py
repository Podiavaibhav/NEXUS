from apps.common.roles import ALL_ROLES, MANAGEMENT_ROLES
from apps.common.viewsets import OrgScopedModelViewSet

from .models import Warehouse
from .serializers import WarehouseSerializer


class WarehouseViewSet(OrgScopedModelViewSet):
    queryset = Warehouse.objects.all()
    serializer_class = WarehouseSerializer
    filterset_fields = ["is_active"]
    search_fields = ["name", "code", "city"]
    ordering_fields = ["name", "code", "created_at"]
    ordering = ["name"]

    def get_required_roles(self):
        if self.action in ("list", "retrieve"):
            return ALL_ROLES
        return MANAGEMENT_ROLES
