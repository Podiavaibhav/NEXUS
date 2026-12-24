from rest_framework.permissions import BasePermission

from .tenancy import get_active_membership


class OrganizationRolePermission(BasePermission):
    """Check the member's role inside the active organization.

    Views declare `required_roles` (a set) or implement `get_required_roles()`.
    If neither is declared, any authenticated user is allowed.
    """

    message = "Your role does not allow this action."

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        roles = getattr(view, "required_roles", None)
        if roles is None and hasattr(view, "get_required_roles"):
            roles = view.get_required_roles()
        if roles is None:
            return True

        membership = get_active_membership(request)
        return membership.role in roles


def roles_for_action(read_roles, write_roles):
    """Return a `get_required_roles` method for a ViewSet with list/retrieve reads."""

    def get_required_roles(self):
        if self.action in ("list", "retrieve"):
            return read_roles
        return write_roles

    return get_required_roles
