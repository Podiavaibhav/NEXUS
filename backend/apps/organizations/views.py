from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.common.pagination import StandardResultsSetPagination
from apps.common.roles import ADMIN_ROLES, ALL_ROLES, OWNER
from apps.common.tenancy import get_org_for_member

from . import services
from .models import Invitation, Membership, Organization
from .serializers import (
    AcceptInvitationSerializer,
    InvitationCreateSerializer,
    InvitationSerializer,
    MemberRoleUpdateSerializer,
    MemberSerializer,
    OnboardingSerializer,
    OrganizationCreateSerializer,
    OrganizationSerializer,
    OrganizationUpdateSerializer,
    TransferOwnershipSerializer,
)


class OrganizationListCreateView(generics.ListCreateAPIView):
    serializer_class = OrganizationSerializer
    permission_classes = [IsAuthenticated]
    required_roles = None
    pagination_class = StandardResultsSetPagination

    def get_queryset(self):
        return (
            Organization.objects.filter(
                memberships__user=self.request.user, memberships__status=Membership.Status.ACTIVE
            )
            .distinct()
            .order_by("name")
        )

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        roles = dict(
            Membership.objects.filter(user=request.user).values_list("organization_id", "role")
        )
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(
            page, many=True, context={**self.get_serializer_context(), "roles": roles}
        )
        return self.get_paginated_response(serializer.data)

    def create(self, request, *args, **kwargs):
        serializer = OrganizationCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        organization = services.create_organization(user=request.user, **serializer.validated_data)
        output = OrganizationSerializer(
            organization, context={"request": request, "roles": {organization.id: OWNER}}
        )
        return Response(output.data, status=status.HTTP_201_CREATED)


class OrganizationDetailView(APIView):
    permission_classes = [IsAuthenticated]
    required_roles = None

    @extend_schema(responses={200: OrganizationSerializer}, tags=["organizations"])
    def get(self, request, pk):
        membership = get_org_for_member(request.user, pk)
        org = membership.organization
        return Response(
            OrganizationSerializer(org, context={"roles": {org.id: membership.role}}).data
        )

    @extend_schema(
        request=OrganizationUpdateSerializer,
        responses={200: OrganizationSerializer},
        tags=["organizations"],
    )
    def patch(self, request, pk):
        membership = get_org_for_member(request.user, pk, ADMIN_ROLES)
        serializer = OrganizationUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        org = services.update_organization(
            organization=membership.organization, actor=request.user, data=serializer.validated_data
        )
        return Response(
            OrganizationSerializer(org, context={"roles": {org.id: membership.role}}).data
        )

    @extend_schema(request=None, responses={204: None}, tags=["organizations"])
    def delete(self, request, pk):
        membership = get_org_for_member(request.user, pk, OWNER)
        org = membership.organization
        org.is_active = False
        org.save(update_fields=["is_active", "updated_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class MemberListCreateView(generics.ListCreateAPIView):
    serializer_class = MemberSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = StandardResultsSetPagination

    def get_org(self):
        if not hasattr(self, "_membership"):
            self._membership = get_org_for_member(self.request.user, self.kwargs["pk"], ADMIN_ROLES)
        return self._membership.organization

    def get_queryset(self):
        return (
            Membership.objects.filter(organization=self.get_org())
            .select_related("user")
            .order_by("joined_at")
        )

    def create(self, request, *args, **kwargs):
        membership = get_org_for_member(request.user, self.kwargs["pk"], ADMIN_ROLES)
        serializer = InvitationCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        invitation, raw_token = services.invite_member(
            organization=membership.organization,
            actor_membership=membership,
            **serializer.validated_data,
        )
        output = InvitationSerializer(invitation, context={"raw_token": raw_token})
        return Response(output.data, status=status.HTTP_201_CREATED)


class MemberDetailView(APIView):
    permission_classes = [IsAuthenticated]
    required_roles = None

    def _membership(self, request, pk, member_pk):
        actor = get_org_for_member(request.user, pk, ADMIN_ROLES)
        member = get_object_or_404(Membership, id=member_pk, organization=actor.organization)
        return actor, member

    @extend_schema(
        request=MemberRoleUpdateSerializer,
        responses={200: MemberSerializer},
        tags=["organizations"],
    )
    def patch(self, request, pk, member_pk):
        actor, member = self._membership(request, pk, member_pk)
        serializer = MemberRoleUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        member = services.change_member_role(
            organization=actor.organization,
            actor_membership=actor,
            member=member,
            new_role=serializer.validated_data["role"],
        )
        return Response(MemberSerializer(member).data)

    @extend_schema(request=None, responses={204: None}, tags=["organizations"])
    def delete(self, request, pk, member_pk):
        actor, member = self._membership(request, pk, member_pk)
        services.remove_member(
            organization=actor.organization, actor_membership=actor, member=member
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class InvitationListCreateView(generics.ListCreateAPIView):
    serializer_class = InvitationSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = StandardResultsSetPagination

    def get_org(self):
        return get_org_for_member(self.request.user, self.kwargs["pk"], ADMIN_ROLES)

    def get_queryset(self):
        membership = self.get_org()
        return Invitation.objects.filter(organization=membership.organization).select_related(
            "invited_by"
        )

    def create(self, request, *args, **kwargs):
        membership = self.get_org()
        serializer = InvitationCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        invitation, raw_token = services.invite_member(
            organization=membership.organization,
            actor_membership=membership,
            **serializer.validated_data,
        )
        output = InvitationSerializer(invitation, context={"raw_token": raw_token})
        return Response(output.data, status=status.HTTP_201_CREATED)


class InvitationDetailView(APIView):
    permission_classes = [IsAuthenticated]
    required_roles = None

    @extend_schema(request=None, responses={204: None}, tags=["organizations"])
    def delete(self, request, pk, invitation_pk):
        membership = get_org_for_member(request.user, pk, ADMIN_ROLES)
        invitation = get_object_or_404(
            Invitation, id=invitation_pk, organization=membership.organization
        )
        services.revoke_invitation(
            organization=membership.organization, invitation=invitation, actor=request.user
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class AcceptInvitationView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "invite"

    @extend_schema(
        request=AcceptInvitationSerializer, responses={200: dict}, tags=["organizations"]
    )
    def post(self, request):
        serializer = AcceptInvitationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = request.user if request.user.is_authenticated else None
        membership, user = services.accept_invitation(
            raw_token=data["token"],
            user=user,
            display_name=data.get("display_name") or None,
            password=data.get("password") or None,
        )
        from apps.accounts.cookies import set_refresh_cookie
        from apps.accounts.serializers import MeSerializer
        from apps.accounts.views import issue_tokens

        refresh, access = issue_tokens(user)
        response = Response(
            {
                "access": access,
                "user": MeSerializer(user, context={"request": request}).data,
                "membership_id": str(membership.id),
            }
        )
        set_refresh_cookie(response, refresh)
        return response


class OnboardingView(APIView):
    permission_classes = [IsAuthenticated]
    required_roles = None

    @extend_schema(responses={200: OnboardingSerializer}, tags=["organizations"])
    def get(self, request, pk):
        membership = get_org_for_member(request.user, pk, ALL_ROLES)
        org = membership.organization
        from apps.catalog.models import Product
        from apps.customers.models import Customer
        from apps.inventory.models import InventoryBalance
        from apps.orders.models import Order
        from apps.warehouses.models import Warehouse

        flags = {
            "has_product": Product.objects.filter(organization=org).exists(),
            "has_warehouse": Warehouse.objects.filter(organization=org).exists(),
            "has_opening_inventory": InventoryBalance.objects.filter(
                organization=org, on_hand_quantity__gt=0
            ).exists(),
            "has_customer": Customer.objects.filter(organization=org).exists(),
            "has_order": Order.objects.filter(organization=org).exists(),
        }
        flags["completed"] = sum(1 for value in flags.values() if value)
        return Response(OnboardingSerializer(flags).data)


class TransferOwnershipView(APIView):
    permission_classes = [IsAuthenticated]
    required_roles = None

    @extend_schema(
        request=TransferOwnershipSerializer,
        responses={200: MemberSerializer},
        tags=["organizations"],
    )
    def post(self, request, pk):
        membership = get_org_for_member(request.user, pk, OWNER)
        serializer = TransferOwnershipSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_owner = services.transfer_ownership(
            organization=membership.organization,
            actor_membership=membership,
            target_membership_id=serializer.validated_data["membership_id"],
        )
        return Response(MemberSerializer(new_owner).data)
