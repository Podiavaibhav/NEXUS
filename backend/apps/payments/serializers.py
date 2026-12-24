from rest_framework import serializers

from .models import Payment


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = [
            "id",
            "order",
            "provider",
            "status",
            "amount",
            "currency_code",
            "provider_reference",
            "idempotency_key",
            "failure_reason",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields
