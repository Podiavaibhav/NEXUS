import hashlib
import logging
import secrets
from datetime import timedelta
from zoneinfo import ZoneInfo

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify
from rest_framework.exceptions import PermissionDenied

from apps.accounts.models import User
from apps.audit.services import log_action
from apps.common.exceptions import DomainError
from apps.common.roles import ADMIN_ROLES, OWNER

from .models import Invitation, Membership, Organization

logger = logging.getLogger(__name__)


def _unique_org_slug(name: str) -> str:
    base = slugify(name)[:60] or "workspace"
    slug = base
    suffix = 2
    while Organization.objects.filter(slug=slug).exists():
        slug = f"{base}-{suffix}"
        suffix += 1
    return slug


def _send_invitation_email(invitation: Invitation, raw_token: str) -> None:
    url = f"{settings.FRONTEND_URL.rstrip('/')}/invitations/{raw_token}"
    body = (
        f"You have been invited to {invitation.organization.name} on NEXUS Commerce "
        f"with the role {invitation.role}.\n\n"
        f"Accept the invitation here: {url}\n\n"
        f"This link expires on {invitation.expires_at:%Y-%m-%d %H:%M} UTC."
    )
    try:
        send_mail(
            subject=f"Invitation to {invitation.organization.name} on NEXUS Commerce",
            message=body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[invitation.email],
            fail_silently=False,
        )
    except Exception:
        logger.exception("Invitation email could not be sent")


@transaction.atomic
def create_organization(*, user, name, business_type="other", logo=None):
    organization = Organization.objects.create(
        name=name.strip(),
        slug=_unique_org_slug(name),
        business_type=business_type,
        logo=logo,
    )
    Membership.objects.create(
        organization=organization, user=user, role=OWNER, status=Membership.Status.ACTIVE
    )
    log_action(
        organization=organization,
        actor=user,
        action="organization.created",
        resource_type="organization",
        resource_id=organization.id,
        metadata={"name": organization.name},
    )
    return organization


@transaction.atomic
def update_organization(*, organization, actor, data: dict):
    allowed = {"name", "business_type", "logo", "timezone", "currency_code"}
    changed = []
    for field, value in data.items():
        if field not in allowed:
            continue
        if field == "timezone":
            ZoneInfo(value)
        setattr(organization, field, value)
        changed.append(field)
    if changed:
        organization.save(update_fields=[*changed, "updated_at"])
        log_action(
            organization=organization,
            actor=actor,
            action="organization.updated",
            resource_type="organization",
            resource_id=organization.id,
            metadata={"fields": changed},
        )
    return organization


@transaction.atomic
def invite_member(*, organization, actor_membership, email: str, role: str):
    email = email.strip().lower()
    if role not in Membership.Role.values:
        raise DomainError("Invalid role.")
    if actor_membership.role not in ADMIN_ROLES:
        raise PermissionDenied("Your role cannot invite members.")
    if actor_membership.role == Membership.Role.ADMIN and role in ADMIN_ROLES:
        raise PermissionDenied("Only an owner can invite admins or owners.")
    if Membership.objects.filter(organization=organization, user__email__iexact=email).exists():
        raise DomainError("This user is already a member of the organization.")

    Invitation.objects.filter(
        organization=organization, email__iexact=email, accepted_at__isnull=True
    ).delete()

    raw_token = secrets.token_urlsafe(32)
    invitation = Invitation.objects.create(
        organization=organization,
        email=email,
        role=role,
        token_hash=hashlib.sha256(raw_token.encode()).hexdigest(),
        expires_at=timezone.now() + timedelta(days=settings.INVITATION_EXPIRY_DAYS),
        invited_by=actor_membership.user,
    )
    log_action(
        organization=organization,
        actor=actor_membership.user,
        action="invitation.created",
        resource_type="invitation",
        resource_id=invitation.id,
        metadata={"email": email, "role": role},
    )
    transaction.on_commit(lambda: _send_invitation_email(invitation, raw_token))
    return invitation, raw_token


@transaction.atomic
def revoke_invitation(*, organization, invitation, actor):
    if invitation.organization_id != organization.id:
        raise DomainError("Invitation not found.", status_code=404)
    invitation.delete()
    log_action(
        organization=organization,
        actor=actor,
        action="invitation.revoked",
        resource_type="invitation",
        resource_id=invitation.id,
        metadata={"email": invitation.email, "role": invitation.role},
    )


@transaction.atomic
def accept_invitation(*, raw_token: str, user=None, display_name=None, password=None):
    token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
    invitation = (
        Invitation.objects.select_for_update()
        .select_related("organization")
        .filter(token_hash=token_hash)
        .first()
    )
    if (
        invitation is None
        or invitation.accepted_at is not None
        or invitation.expires_at <= timezone.now()
    ):
        raise DomainError("This invitation is invalid, expired or already used.")
    if not invitation.organization.is_active:
        raise DomainError("This organization is not active.")

    if user is None:
        if not display_name or not password:
            raise DomainError("Display name and password are required to accept this invitation.")
        if User.objects.filter(email__iexact=invitation.email).exists():
            raise DomainError(
                "An account with this email already exists. Sign in to accept the invitation."
            )
        validate_password(password)
        user = User.objects.create_user(
            email=invitation.email, password=password, display_name=display_name.strip()
        )
    elif user.email.lower() != invitation.email.lower():
        raise PermissionDenied("This invitation was sent to a different email address.")

    if Membership.objects.filter(organization=invitation.organization, user=user).exists():
        raise DomainError("You are already a member of this organization.")

    membership = Membership.objects.create(
        organization=invitation.organization,
        user=user,
        role=invitation.role,
        status=Membership.Status.ACTIVE,
    )
    invitation.accepted_at = timezone.now()
    invitation.save(update_fields=["accepted_at"])
    log_action(
        organization=invitation.organization,
        actor=user,
        action="invitation.accepted",
        resource_type="invitation",
        resource_id=invitation.id,
        metadata={"role": invitation.role, "email": invitation.email},
    )
    return membership, user


def _active_owner_count(organization, for_update=False) -> int:
    qs = Membership.objects.filter(
        organization=organization, role=Membership.Role.OWNER, status=Membership.Status.ACTIVE
    )
    if for_update:
        qs = qs.select_for_update()
    return qs.count()


@transaction.atomic
def change_member_role(*, organization, actor_membership, member, new_role: str):
    if new_role not in Membership.Role.values:
        raise DomainError("Invalid role.")
    memberships = Membership.objects.select_for_update().filter(organization=organization)
    locked = {m.id: m for m in memberships}
    target = locked.get(member.id)
    actor = locked.get(actor_membership.id)
    if target is None or actor is None:
        raise DomainError("Member not found.", status_code=404)
    if target.user_id == actor.user_id:
        raise DomainError("You cannot change your own role.")
    if actor.role not in ADMIN_ROLES:
        raise PermissionDenied("Your role cannot change member roles.")
    if actor.role == Membership.Role.ADMIN and (
        target.role in ADMIN_ROLES or new_role in ADMIN_ROLES
    ):
        raise PermissionDenied("Only an owner can change owner or admin roles.")
    if target.role == Membership.Role.OWNER and new_role != Membership.Role.OWNER:
        owners = sum(
            1
            for m in locked.values()
            if m.role == Membership.Role.OWNER and m.status == Membership.Status.ACTIVE
        )
        if owners <= 1:
            raise DomainError("The organization must have at least one owner.")
    if target.role == new_role:
        return target
    old_role = target.role
    target.role = new_role
    target.save(update_fields=["role"])
    log_action(
        organization=organization,
        actor=actor.user,
        action="member.role_changed",
        resource_type="membership",
        resource_id=target.id,
        metadata={"user_id": str(target.user_id), "old_role": old_role, "new_role": new_role},
    )
    return target


@transaction.atomic
def remove_member(*, organization, actor_membership, member):
    memberships = Membership.objects.select_for_update().filter(organization=organization)
    locked = {m.id: m for m in memberships}
    target = locked.get(member.id)
    actor = locked.get(actor_membership.id)
    if target is None or actor is None:
        raise DomainError("Member not found.", status_code=404)
    if target.user_id == actor.user_id:
        raise DomainError("You cannot remove yourself from the organization.")
    if actor.role not in ADMIN_ROLES:
        raise PermissionDenied("Your role cannot remove members.")
    if actor.role == Membership.Role.ADMIN and target.role in ADMIN_ROLES:
        raise PermissionDenied("Only an owner can remove owners or admins.")
    if target.role == Membership.Role.OWNER:
        owners = sum(
            1
            for m in locked.values()
            if m.role == Membership.Role.OWNER and m.status == Membership.Status.ACTIVE
        )
        if owners <= 1:
            raise DomainError("The organization must have at least one owner.")
    metadata = {"user_id": str(target.user_id), "role": target.role}
    target_id = target.id
    target.delete()
    log_action(
        organization=organization,
        actor=actor.user,
        action="member.removed",
        resource_type="membership",
        resource_id=target_id,
        metadata=metadata,
    )


@transaction.atomic
def transfer_ownership(*, organization, actor_membership, target_membership_id):
    if actor_membership.role != Membership.Role.OWNER:
        raise PermissionDenied("Only an owner can transfer ownership.")
    memberships = Membership.objects.select_for_update().filter(
        organization=organization, status=Membership.Status.ACTIVE
    )
    locked = {m.id: m for m in memberships}
    actor = locked.get(actor_membership.id)
    target = locked.get(target_membership_id)
    if actor is None or target is None:
        raise DomainError("Target member not found.", status_code=404)
    if target.id == actor.id:
        raise DomainError("You already own this organization.")
    target.role = Membership.Role.OWNER
    actor.role = Membership.Role.ADMIN
    target.save(update_fields=["role"])
    actor.save(update_fields=["role"])
    log_action(
        organization=organization,
        actor=actor.user,
        action="organization.ownership_transferred",
        resource_type="organization",
        resource_id=organization.id,
        metadata={
            "new_owner_user_id": str(target.user_id),
            "previous_owner_user_id": str(actor.user_id),
        },
    )
    return target


@transaction.atomic
def allocate_sequence(org_id, field: str) -> int:
    """Lock the organization row, take the next number and increment it."""
    if field not in ("next_order_seq", "next_po_seq"):
        raise ValueError("Unknown sequence field.")
    org = Organization.objects.select_for_update().get(id=org_id)
    value = getattr(org, field)
    setattr(org, field, value + 1)
    org.save(update_fields=[field])
    return value
