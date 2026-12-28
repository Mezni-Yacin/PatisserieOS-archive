from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from apps.tenants.models import Tenant

from .models import (
    PLATFORM_MODULES,
    PlatformAnnouncement,
    PlatformSetting,
    SaaSInvoice,
    SaaSPayment,
)


class SaaSPaymentSerializer(serializers.ModelSerializer):
    tenant_name = serializers.CharField(source="tenant.name", read_only=True)
    tenant_slug = serializers.CharField(source="tenant.slug", read_only=True)
    plan_code = serializers.CharField(source="subscription.plan.code", read_only=True)

    class Meta:
        model = SaaSPayment
        fields = (
            "id",
            "tenant",
            "tenant_name",
            "tenant_slug",
            "subscription",
            "plan_code",
            "amount",
            "currency",
            "method",
            "status",
            "reference",
            "notes",
            "recorded_by",
            "paid_at",
            "refunded_at",
            "created_at",
        )
        read_only_fields = (
            "id",
            "tenant",
            "currency",
            "status",
            "recorded_by",
            "paid_at",
            "refunded_at",
            "created_at",
        )

    @transaction.atomic
    def create(self, validated_data):
        request = self.context["request"]
        subscription = validated_data["subscription"]
        payment = SaaSPayment.objects.create(
            tenant=subscription.tenant,
            currency=subscription.tenant.default_currency,
            recorded_by=request.user,
            **validated_data,
        )
        SaaSInvoice.objects.create(
            tenant=subscription.tenant,
            subscription=subscription,
            payment=payment,
            amount=payment.amount,
            currency=payment.currency,
            due_at=timezone.now() + timedelta(days=14),
        )
        return payment


class SaaSInvoiceSerializer(serializers.ModelSerializer):
    tenant_name = serializers.CharField(source="tenant.name", read_only=True)
    tenant_slug = serializers.CharField(source="tenant.slug", read_only=True)
    plan_code = serializers.CharField(source="subscription.plan.code", read_only=True)
    payment_reference = serializers.CharField(source="payment.reference", read_only=True)

    class Meta:
        model = SaaSInvoice
        fields = (
            "id",
            "number",
            "tenant",
            "tenant_name",
            "tenant_slug",
            "subscription",
            "plan_code",
            "payment",
            "payment_reference",
            "amount",
            "currency",
            "status",
            "issued_at",
            "due_at",
            "paid_at",
        )
        read_only_fields = fields


class PlatformAnnouncementSerializer(serializers.ModelSerializer):
    tenant_name = serializers.CharField(source="tenant.name", read_only=True)
    created_by_email = serializers.EmailField(source="created_by.email", read_only=True)

    class Meta:
        model = PlatformAnnouncement
        fields = (
            "id",
            "title",
            "body",
            "severity",
            "status",
            "tenant",
            "tenant_name",
            "starts_at",
            "ends_at",
            "created_by",
            "created_by_email",
            "created_at",
        )
        read_only_fields = (
            "id",
            "status",
            "created_by",
            "created_at",
        )

    def validate(self, attrs):
        starts_at = attrs.get("starts_at", timezone.now())
        ends_at = attrs.get("ends_at")
        if ends_at and ends_at <= starts_at:
            raise serializers.ValidationError(
                {"ends_at": "La date de fin doit être postérieure au début."}
            )
        return attrs


class ModuleOverrideInputSerializer(serializers.Serializer):
    tenant = serializers.SlugRelatedField(
        slug_field="slug", queryset=Tenant.objects.all()
    )
    module_code = serializers.ChoiceField(
        choices=PLATFORM_MODULES
    )
    enabled = serializers.BooleanField()
    note = serializers.CharField(required=False, allow_blank=True, max_length=500)


class PlatformSettingsUpdateSerializer(serializers.Serializer):
    settings = serializers.DictField(child=serializers.JSONField())

    def validate_settings(self, values):
        allowed_keys = {key for key, _ in PlatformSetting.Key.choices}
        unknown = set(values) - allowed_keys
        if unknown:
            raise serializers.ValidationError(
                f"Paramètre(s) inconnu(s) : {', '.join(sorted(unknown))}."
            )

        validators = {
            PlatformSetting.Key.PLATFORM_NAME: serializers.CharField(
                allow_blank=False, max_length=100
            ),
            PlatformSetting.Key.SUPPORT_EMAIL: serializers.EmailField(
                allow_blank=True
            ),
            PlatformSetting.Key.SUPPORT_PHONE: serializers.CharField(
                allow_blank=True, max_length=30
            ),
            PlatformSetting.Key.DEFAULT_TRIAL_DAYS: serializers.IntegerField(
                min_value=0, max_value=365
            ),
            PlatformSetting.Key.MAINTENANCE_MODE: serializers.BooleanField(),
            PlatformSetting.Key.DEFAULT_CURRENCY: serializers.RegexField(
                regex=r"^[A-Z]{3}$"
            ),
            PlatformSetting.Key.INVOICE_PREFIX: serializers.RegexField(
                regex=r"^[A-Z0-9-]{1,10}$"
            ),
        }
        cleaned = {}
        for key, value in values.items():
            field = validators[key]
            cleaned[key] = field.run_validation(value)
        return cleaned

