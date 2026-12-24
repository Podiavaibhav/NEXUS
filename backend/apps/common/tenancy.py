import uuid

from django.http import Http404
from rest_framework.exceptions import PermissionDenied

ORG_HEADER = "X-Organization-Id"


def get_active_organization(request):
    """Resolve the organization from the X-Organization-Id header and verify membership.

    Raises PermissionDenied for missing, malformed, inactive or foreign organizations so
    that other tenants' organizations are never revealed.
    """
    if getattr(request, "_nexus_organization", None) is not None:
        return request._nexus_organization

    org_id = request.headers.get(ORG_HEADER)
    if not org_id:
        raise PermissionDenied(f"The {ORG_HEADER} header is required.")
    try:
        org_uuid = uuid.UUID(str(org_id))
    except (ValueError, AttributeError):
        raise PermissionDenied("Invalid organization id.") from None

    from apps.organizations.models import Membership

    membership = (
        Membership.objects.select_related("organization")
        .filter(
            organization_id=org_uuid,
            organization__is_active=True,
            user=request.user,
            status=Membership.Status.ACTIVE,
        )
        .first()
    )
    if membership is None:
        raise PermissionDenied("You do not have access to this organization.")

    request._nexus_organization = membership.organization
    request._nexus_membership = membership
    return membership.organization


def get_active_membership(request):
    get_active_organization(request)
    return request._nexus_membership


def get_org_for_member(user, org_id, roles=None):
    """Return the user's membership for an organization id in the URL path.

    Non-members get 404 so foreign organizations are not revealed. A member
    without the required role gets 403.
    """
    from apps.organizations.models import Membership

    membership = (
        Membership.objects.select_related("organization", "user")
        .filter(
            organization_id=org_id,
            organization__is_active=True,
            user=user,
            status=Membership.Status.ACTIVE,
        )
        .first()
    )
    if membership is None:
        raise Http404
    if roles is not None and membership.role not in roles:
        raise PermissionDenied("Your role does not allow this action.")
    return membership
