import re

from rest_framework import serializers

from .models import Warehouse

CODE_RE = re.compile(r"^[A-Z0-9_-]{2,24}$")


class WarehouseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Warehouse
        fields = [
            "id",
            "name",
            "code",
            "line1",
            "line2",
            "city",
            "state",
            "postal_code",
            "country",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError("Warehouse name must be at least 2 characters.")
        return value

    def validate_code(self, value):
        value = value.strip().upper()
        if not CODE_RE.match(value):
            raise serializers.ValidationError(
                "Use 2 to 24 letters, digits, hyphens or underscores for the warehouse code."
            )
        organization = self.context.get("organization")
        if organization is not None:
            qs = Warehouse.objects.filter(organization=organization, code__iexact=value)
            if self.instance is not None:
                qs = qs.exclude(id=self.instance.id)
            if qs.exists():
                raise serializers.ValidationError("A warehouse with this code already exists.")
        return value


class WarehouseSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Warehouse
        fields = ["id", "name", "code", "is_active"]
