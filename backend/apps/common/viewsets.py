from rest_framework.permissions import IsAuthenticated
from rest_framework.viewsets import ModelViewSet, ReadOnlyModelViewSet

from .permissions import OrganizationRolePermission
from .tenancy import get_active_organization


class OrgScopedMixin:
    """Scope every queryset and create to the active organization."""

    permission_classes = [IsAuthenticated, OrganizationRolePermission]

    def get_organization(self):
        if not hasattr(self, "_nexus_org"):
            self._nexus_org = get_active_organization(self.request)
        return self._nexus_org

    def get_queryset(self):
        return super().get_queryset().filter(organization=self.get_organization())

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["organization"] = self.get_organization()
        return context

    def perform_create(self, serializer):
        serializer.save(organization=self.get_organization())


class OrgScopedModelViewSet(OrgScopedMixin, ModelViewSet):
    pass


class OrgScopedReadOnlyViewSet(OrgScopedMixin, ReadOnlyModelViewSet):
    pass
