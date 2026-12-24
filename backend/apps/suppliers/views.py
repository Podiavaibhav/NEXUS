from apps.common.roles import MANAGEMENT_ROLES
from apps.common.viewsets import OrgScopedModelViewSet

from .models import Supplier
from .serializers import SupplierSerializer


class SupplierViewSet(OrgScopedModelViewSet):
    queryset = Supplier.objects.all()
    serializer_class = SupplierSerializer
    required_roles = MANAGEMENT_ROLES
    filterset_fields = ["is_active"]
    search_fields = ["name", "contact_name", "email", "phone"]
    ordering_fields = ["name", "created_at"]
    ordering = ["name"]
