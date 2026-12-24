from zoneinfo import available_timezones

from rest_framework import serializers

from apps.accounts.serializers import UserSerializer
from apps.common.validators import validate_image_file

from .models import Invitation, Membership, Organization

VALID_TIMEZONES = available_timezones()


def validate_timezone(value):
    if value not in VALID_TIMEZONES:
        raise serializers.ValidationError("Select a valid IANA timezone, for example Asia/Kolkata.")
    return value


class OrganizationSerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()

    class Meta:
        model = Organization
        fields = [
            "id",
            "name",
            "slug",
            "business_type",
            "logo",
            "timezone",
            "currency_code",
            "is_active",
            "role",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_role(self, obj):
        roles = self.context.get("roles")
        if roles is not None:
            return roles.get(obj.id)
        request = self.context.get("request")
        if request is None:
            return None
        membership = obj.memberships.filter(user=request.user).first()
        return membership.role if membership else None


class OrganizationCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=160, min_length=2)
    business_type = serializers.ChoiceField(
        choices=Organization.BusinessType.choices, default=Organization.BusinessType.OTHER
    )
    logo = serializers.ImageField(required=False, allow_null=True)

    def validate_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError("Organization name must be at least 2 characters.")
        return value

    def validate_logo(self, value):
        validate_image_file(value)
        return value


class OrganizationUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=160, min_length=2, required=False)
    business_type = serializers.ChoiceField(
        choices=Organization.BusinessType.choices, required=False
    )
    logo = serializers.ImageField(required=False, allow_null=True)
    timezone = serializers.CharField(max_length=64, required=False)
    currency_code = serializers.CharField(max_length=3, required=False)

    def validate_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError("Organization name must be at least 2 characters.")
        return value

    def validate_timezone(self, value):
        return validate_timezone(value)

    def validate_currency_code(self, value):
        value = value.strip().upper()
        if not value.isalpha() or len(value) != 3:
            raise serializers.ValidationError("Use a 3-letter currency code, for example INR.")
        return value

    def validate_logo(self, value):
        validate_image_file(value)
        return value


class MemberSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = Membership
        fields = ["id", "user", "role", "status", "joined_at"]
        read_only_fields = fields


class InvitationSerializer(serializers.ModelSerializer):
    invited_by_name = serializers.CharField(
        source="invited_by.display_name", read_only=True, default=None
    )
    invite_url = serializers.SerializerMethodField()

    class Meta:
        model = Invitation
        fields = [
            "id",
            "email",
            "role",
            "expires_at",
            "accepted_at",
            "invited_by_name",
            "invite_url",
            "created_at",
        ]
        read_only_fields = fields

    def get_invite_url(self, obj):
        raw_token = self.context.get("raw_token")
        if not raw_token:
            return None
        from apps.common.http import frontend_url_for

        base = frontend_url_for(self.context.get("request"))
        return f"{base}/invitations/{raw_token}"


class InvitationCreateSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    role = serializers.ChoiceField(choices=Membership.Role.choices, default=Membership.Role.STAFF)


class AcceptInvitationSerializer(serializers.Serializer):
    token = serializers.CharField(max_length=256)
    display_name = serializers.CharField(max_length=120, required=False, allow_blank=True)
    password = serializers.CharField(
        write_only=True, required=False, allow_blank=True, max_length=128
    )


class MemberRoleUpdateSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=Membership.Role.choices)


class TransferOwnershipSerializer(serializers.Serializer):
    membership_id = serializers.UUIDField()


class OnboardingSerializer(serializers.Serializer):
    has_product = serializers.BooleanField()
    has_warehouse = serializers.BooleanField()
    has_opening_inventory = serializers.BooleanField()
    has_customer = serializers.BooleanField()
    has_order = serializers.BooleanField()
    completed = serializers.IntegerField()
