from django.db import transaction
from rest_framework import serializers

from .models import Address, Customer


class AddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = Address
        fields = [
            "id",
            "address_type",
            "line1",
            "line2",
            "city",
            "state",
            "postal_code",
            "country",
            "is_default",
        ]
        read_only_fields = ["id"]


class CustomerSerializer(serializers.ModelSerializer):
    addresses = AddressSerializer(many=True, required=False)
    orders_count = serializers.SerializerMethodField()

    class Meta:
        model = Customer
        fields = [
            "id",
            "name",
            "email",
            "phone",
            "notes",
            "addresses",
            "orders_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at", "orders_count"]

    def get_orders_count(self, obj):
        annotated = getattr(obj, "orders_count_annotated", None)
        if annotated is not None:
            return annotated
        return obj.orders.count()

    def validate_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError("Customer name must be at least 2 characters.")
        return value

    def validate_addresses(self, addresses):
        default_types = set()
        for address in addresses:
            if address.get("is_default"):
                address_type = address.get("address_type", Address.Type.SHIPPING)
                if address_type in default_types:
                    raise serializers.ValidationError(
                        "Only one default address is allowed for each address type."
                    )
                default_types.add(address_type)
        return addresses

    def _ensure_defaults(self, addresses):
        seen = set()
        for address in addresses:
            address_type = address.get("address_type", Address.Type.SHIPPING)
            if address_type in seen:
                address["is_default"] = False
            else:
                if "is_default" not in address:
                    address["is_default"] = True
                seen.add(address_type)

    @transaction.atomic
    def create(self, validated_data):
        # `perform_create` passes the organization into `save()`; pop it so it is not
        # forwarded twice to `objects.create`.
        organization = validated_data.pop("organization", None) or self.context["organization"]
        addresses = validated_data.pop("addresses", [])
        self._ensure_defaults(addresses)
        customer = Customer.objects.create(organization=organization, **validated_data)
        for address in addresses:
            Address.objects.create(organization=organization, customer=customer, **address)
        return customer

    @transaction.atomic
    def update(self, instance, validated_data):
        addresses = validated_data.pop("addresses", None)
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()
        if addresses is not None:
            self._ensure_defaults(addresses)
            instance.addresses.all().delete()
            for address in addresses:
                Address.objects.create(
                    organization=instance.organization, customer=instance, **address
                )
        return instance
