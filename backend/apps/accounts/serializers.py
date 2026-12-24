from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed

from .models import User


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "email", "display_name", "date_joined"]
        read_only_fields = ["id", "email", "date_joined"]


class OrganizationMembershipSummarySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    name = serializers.CharField()
    slug = serializers.CharField()
    business_type = serializers.CharField()
    currency_code = serializers.CharField()
    timezone = serializers.CharField()
    role = serializers.CharField()
    is_active = serializers.BooleanField()


class MeSerializer(UserSerializer):
    organizations = serializers.SerializerMethodField()

    class Meta(UserSerializer.Meta):
        fields = [*UserSerializer.Meta.fields, "organizations"]

    def get_organizations(self, obj):
        memberships = (
            obj.memberships.filter(status="active", organization__is_active=True)
            .select_related("organization")
            .order_by("organization__name")
        )
        data = []
        for membership in memberships:
            org = membership.organization
            data.append(
                {
                    "id": str(org.id),
                    "name": org.name,
                    "slug": org.slug,
                    "business_type": org.business_type,
                    "currency_code": org.currency_code,
                    "timezone": org.timezone,
                    "role": membership.role,
                    "is_active": org.is_active,
                }
            )
        return data


class RegisterSerializer(serializers.Serializer):
    display_name = serializers.CharField(max_length=120)
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, min_length=8, max_length=128)

    def validate_email(self, value):
        email = value.strip().lower()
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate_display_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError("Display name must be at least 2 characters.")
        return value

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        return User.objects.create_user(
            email=validated_data["email"],
            password=validated_data["password"],
            display_name=validated_data["display_name"],
        )


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, max_length=128)

    def validate(self, attrs):
        email = attrs["email"].strip().lower()
        user = authenticate(
            request=self.context.get("request"), username=email, password=attrs["password"]
        )
        if user is None or not user.is_active:
            raise AuthenticationFailed("Invalid email or password.")
        attrs["user"] = user
        return attrs
