from django.urls import path

from .views import (
    AcceptInvitationView,
    InvitationDetailView,
    InvitationListCreateView,
    MemberDetailView,
    MemberListCreateView,
    OnboardingView,
    OrganizationDetailView,
    OrganizationListCreateView,
    TransferOwnershipView,
)

urlpatterns = [
    path("organizations/", OrganizationListCreateView.as_view(), name="organization-list"),
    path("organizations/<uuid:pk>/", OrganizationDetailView.as_view(), name="organization-detail"),
    path(
        "organizations/<uuid:pk>/members/",
        MemberListCreateView.as_view(),
        name="organization-members",
    ),
    path(
        "organizations/<uuid:pk>/members/<uuid:member_pk>/",
        MemberDetailView.as_view(),
        name="organization-member-detail",
    ),
    path(
        "organizations/<uuid:pk>/invitations/",
        InvitationListCreateView.as_view(),
        name="organization-invitations",
    ),
    path(
        "organizations/<uuid:pk>/invitations/<uuid:invitation_pk>/",
        InvitationDetailView.as_view(),
        name="organization-invitation-detail",
    ),
    path(
        "organizations/<uuid:pk>/onboarding/",
        OnboardingView.as_view(),
        name="organization-onboarding",
    ),
    path(
        "organizations/<uuid:pk>/transfer-ownership/",
        TransferOwnershipView.as_view(),
        name="organization-transfer-ownership",
    ),
    path("invitations/accept/", AcceptInvitationView.as_view(), name="invitation-accept"),
]
