from django.db import transaction
from django.db.models import Q
from django.db.models import Sum
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from django.contrib.auth import get_user_model

from apps.api.permissions import HasTenantAccess
from apps.subscriptions.models import ACTIVE_LIKE_STATUSES, Subscription
from apps.tenants.models import Tenant

from .models import (
    PLATFORM_MODULES,
    PlatformAnnouncement,
    PlatformSetting,
    SaaSInvoice,
    SaaSPayment,
    TenantModuleOverride,
)
from .permissions import IsPlatformAdmin
from .services import record_platform_action
from .serializers import (
    ModuleOverrideInputSerializer,
    PlatformAnnouncementSerializer,
    PlatformSettingsUpdateSerializer,
    SaaSInvoiceSerializer,
    SaaSPaymentSerializer,
)


DEFAULT_SETTINGS = {
    PlatformSetting.Key.PLATFORM_NAME: "PatisserieOS",
    PlatformSetting.Key.SUPPORT_EMAIL: "",
    PlatformSetting.Key.SUPPORT_PHONE: "",
    PlatformSetting.Key.DEFAULT_TRIAL_DAYS: 14,
    PlatformSetting.Key.MAINTENANCE_MODE: False,
    PlatformSetting.Key.DEFAULT_CURRENCY: "TND",
    PlatformSetting.Key.INVOICE_PREFIX: "POS",
}
User = get_user_model()


class PlatformSummaryView(APIView):
    permission_classes = [IsAuthenticated, IsPlatformAdmin]

    def get(self, request):
        active_subscriptions = Subscription.objects.filter(
            status__in=ACTIVE_LIKE_STATUSES
        ).select_related("plan")
        monthly_revenue = sum(
            (
                subscription.price_at_subscription
                if subscription.billing_cycle == Subscription.BillingCycle.MONTHLY
                else subscription.price_at_subscription / 12
            )
            for subscription in active_subscriptions
        )
        paid_total = (
            SaaSPayment.objects.filter(status=SaaSPayment.Status.PAID)
            .aggregate(total=Sum("amount"))["total"]
            or 0
        )
        return Response(
            {
                "tenants": {
                    "total": Tenant.objects.count(),
                    "active": Tenant.objects.filter(
                        is_active=True, status=Tenant.Status.ACTIVE
                    ).count(),
                },
                "users": User.objects.count(),
                "subscriptions": {
                    "active": active_subscriptions.count(),
                    "trialing": Subscription.objects.filter(
                        status=Subscription.Status.TRIALING
                    ).count(),
                    "past_due": Subscription.objects.filter(
                        status=Subscription.Status.PAST_DUE
                    ).count(),
                },
                "monthly_recurring_revenue": str(monthly_revenue),
                "paid_total": str(paid_total),
                "unpaid_invoices": SaaSInvoice.objects.filter(
                    status=SaaSInvoice.Status.ISSUED
                ).count(),
            }
        )


class SaaSPaymentViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated, IsPlatformAdmin]
    serializer_class = SaaSPaymentSerializer
    filterset_fields = ("status", "method", "tenant", "subscription")
    search_fields = ("tenant__name", "tenant__slug", "reference")
    ordering_fields = ("created_at", "amount", "paid_at")
    ordering = ("-created_at",)

    def get_queryset(self):
        return SaaSPayment.objects.select_related(
            "tenant", "subscription__plan", "recorded_by"
        )

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = serializer.save()
        record_platform_action(
            request,
            action="saas.payment.created",
            entity_type="SaaSPayment",
            entity_id=payment.pk,
            tenant=payment.tenant,
            changes={"status": {"old": None, "new": payment.status}},
        )
        return Response(
            self.get_serializer(payment).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"], url_path="mark-paid")
    def mark_paid(self, request, pk=None):
        with transaction.atomic():
            payment = self.get_object()
            if payment.status != SaaSPayment.Status.PENDING:
                return Response(
                    {"detail": "Seul un paiement en attente peut être confirmé."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            payment.status = SaaSPayment.Status.PAID
            payment.paid_at = timezone.now()
            payment.save()

            invoice = payment.invoice
            invoice.status = SaaSInvoice.Status.PAID
            invoice.paid_at = payment.paid_at
            invoice.save()
            record_platform_action(
                request,
                action="saas.payment.confirmed",
                entity_type="SaaSPayment",
                entity_id=payment.pk,
                tenant=payment.tenant,
                changes={"status": {"old": SaaSPayment.Status.PENDING, "new": payment.status}},
            )

        return Response(self.get_serializer(payment).data)

    @action(detail=True, methods=["post"], url_path="mark-failed")
    @transaction.atomic
    def mark_failed(self, request, pk=None):
        payment = self.get_object()
        if payment.status != SaaSPayment.Status.PENDING:
            return Response(
                {"detail": "Seul un paiement en attente peut être déclaré échoué."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        payment.status = SaaSPayment.Status.FAILED
        payment.save()
        record_platform_action(
            request,
            action="saas.payment.failed",
            entity_type="SaaSPayment",
            entity_id=payment.pk,
            tenant=payment.tenant,
            severity="warning",
            changes={"status": {"old": SaaSPayment.Status.PENDING, "new": payment.status}},
        )
        return Response(self.get_serializer(payment).data)

    @action(detail=True, methods=["post"])
    def refund(self, request, pk=None):
        with transaction.atomic():
            payment = self.get_object()
            if payment.status != SaaSPayment.Status.PAID:
                return Response(
                    {"detail": "Seul un paiement confirmé peut être remboursé."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            payment.status = SaaSPayment.Status.REFUNDED
            payment.refunded_at = timezone.now()
            payment.save()

            invoice = payment.invoice
            invoice.status = SaaSInvoice.Status.VOID
            invoice.paid_at = None
            invoice.save()
            record_platform_action(
                request,
                action="saas.payment.refunded",
                entity_type="SaaSPayment",
                entity_id=payment.pk,
                tenant=payment.tenant,
                severity="warning",
                changes={"status": {"old": SaaSPayment.Status.PAID, "new": payment.status}},
            )

        return Response(self.get_serializer(payment).data)


class SaaSInvoiceViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated, IsPlatformAdmin]
    serializer_class = SaaSInvoiceSerializer
    filterset_fields = ("status", "tenant", "subscription")
    search_fields = ("number", "tenant__name", "tenant__slug")
    ordering_fields = ("issued_at", "due_at", "amount")
    ordering = ("-issued_at",)

    def get_queryset(self):
        return SaaSInvoice.objects.select_related(
            "tenant", "subscription__plan", "payment"
        )


class PlatformModulesView(APIView):
    permission_classes = [IsAuthenticated, IsPlatformAdmin]

    def _get_tenant(self, request):
        slug = request.query_params.get("tenant") or request.data.get("tenant")
        if not slug:
            raise ValidationError({"tenant": "Sélectionnez une entreprise."})
        try:
            return Tenant.objects.get(slug=slug)
        except Tenant.DoesNotExist:
            raise ValidationError({"tenant": "Entreprise introuvable."})

    def _response(self, tenant):
        subscription = (
            Subscription.objects.filter(
                tenant=tenant, status__in=ACTIVE_LIKE_STATUSES
            )
            .select_related("plan")
            .order_by("-created_at")
            .first()
        )
        plan_features = subscription.plan.features if subscription else {}
        overrides = {
            override.module_code: override
            for override in TenantModuleOverride.objects.filter(tenant=tenant)
        }
        return {
            "tenant": {"id": str(tenant.id), "name": tenant.name, "slug": tenant.slug},
            "plan_code": subscription.plan.code if subscription else None,
            "modules": [
                {
                    "code": code,
                    "label": label,
                    "plan_enabled": bool(plan_features.get(code, False)),
                    "enabled": (
                        overrides[code].enabled
                        if code in overrides
                        else bool(plan_features.get(code, False))
                    ),
                    "overridden": code in overrides,
                    "note": overrides[code].note if code in overrides else "",
                }
                for code, label in PLATFORM_MODULES
            ],
        }

    def get(self, request):
        return Response(self._response(self._get_tenant(request)))

    @transaction.atomic
    def post(self, request):
        serializer = ModuleOverrideInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data
        previous = TenantModuleOverride.objects.filter(
            tenant=validated["tenant"], module_code=validated["module_code"]
        ).first()
        override, _ = TenantModuleOverride.objects.update_or_create(
            tenant=validated["tenant"],
            module_code=validated["module_code"],
            defaults={
                "enabled": validated["enabled"],
                "note": validated.get("note", ""),
                "updated_by": request.user,
            },
        )
        record_platform_action(
            request,
            action="platform.module.updated",
            entity_type="TenantModuleOverride",
            entity_id=override.pk,
            tenant=override.tenant,
            changes={
                "enabled": {
                    "old": previous.enabled if previous else None,
                    "new": override.enabled,
                }
            },
        )
        return Response(
            self._response(override.tenant),
            status=status.HTTP_200_OK,
        )

    @transaction.atomic
    def delete(self, request):
        tenant = self._get_tenant(request)
        module_code = request.query_params.get("module_code")
        if module_code not in {code for code, _ in PLATFORM_MODULES}:
            raise ValidationError({"module_code": "Module inconnu."})
        previous = TenantModuleOverride.objects.filter(
            tenant=tenant, module_code=module_code
        ).first()
        TenantModuleOverride.objects.filter(
            tenant=tenant, module_code=module_code
        ).delete()
        if previous:
            record_platform_action(
                request,
                action="platform.module.reset",
                entity_type="TenantModuleOverride",
                entity_id=previous.pk,
                tenant=tenant,
                changes={"enabled": {"old": previous.enabled, "new": "plan_default"}},
            )
        return Response(self._response(tenant))


class PlatformSettingsView(APIView):
    permission_classes = [IsAuthenticated, IsPlatformAdmin]

    def get(self, request):
        stored = dict(
            PlatformSetting.objects.values_list("key", "value")
        )
        return Response(
            {
                "settings": [
                    {
                        "key": key,
                        "label": label,
                        "value": stored.get(key, DEFAULT_SETTINGS[key]),
                    }
                    for key, label in PlatformSetting.Key.choices
                ]
            }
        )

    def patch(self, request):
        serializer = PlatformSettingsUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            for key, value in serializer.validated_data["settings"].items():
                previous = PlatformSetting.objects.filter(key=key).first()
                old_value = previous.value if previous else DEFAULT_SETTINGS[key]
                PlatformSetting.objects.update_or_create(
                    key=key,
                    defaults={"value": value, "updated_by": request.user},
                )
                if old_value != value:
                    record_platform_action(
                        request,
                        action="platform.setting.updated",
                        entity_type="PlatformSetting",
                        entity_id=key,
                        changes={"value": {"old": old_value, "new": value}},
                    )
        return self.get(request)


class PlatformAnnouncementViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsPlatformAdmin]
    serializer_class = PlatformAnnouncementSerializer
    filterset_fields = ("status", "severity", "tenant")
    search_fields = ("title", "body", "tenant__name")
    ordering_fields = ("created_at", "starts_at")
    ordering = ("-created_at",)

    def get_queryset(self):
        return PlatformAnnouncement.objects.select_related("tenant", "created_by")

    def perform_create(self, serializer):
        with transaction.atomic():
            announcement = serializer.save(created_by=self.request.user)
            record_platform_action(
                self.request,
                action="platform.announcement.created",
                entity_type="PlatformAnnouncement",
                entity_id=announcement.pk,
                tenant=announcement.tenant,
            )

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def publish(self, request, pk=None):
        announcement = self.get_object()
        old_status = announcement.status
        if announcement.status == PlatformAnnouncement.Status.ARCHIVED:
            return Response(
                {"detail": "Une annonce archivée ne peut pas être publiée."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        announcement.status = PlatformAnnouncement.Status.PUBLISHED
        announcement.save()
        record_platform_action(
            request,
            action="platform.announcement.published",
            entity_type="PlatformAnnouncement",
            entity_id=announcement.pk,
            tenant=announcement.tenant,
            changes={"status": {"old": old_status, "new": announcement.status}},
        )
        return Response(self.get_serializer(announcement).data)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def archive(self, request, pk=None):
        announcement = self.get_object()
        announcement.status = PlatformAnnouncement.Status.ARCHIVED
        announcement.save()
        record_platform_action(
            request,
            action="platform.announcement.archived",
            entity_type="PlatformAnnouncement",
            entity_id=announcement.pk,
            tenant=announcement.tenant,
        )
        return Response(self.get_serializer(announcement).data)


class PublishedAnnouncementsView(APIView):
    permission_classes = [IsAuthenticated, HasTenantAccess]

    def get(self, request):
        now = timezone.now()
        tenant = getattr(request, "tenant", None)
        queryset = PlatformAnnouncement.objects.filter(
            status=PlatformAnnouncement.Status.PUBLISHED,
            starts_at__lte=now,
        ).filter(Q(ends_at__isnull=True) | Q(ends_at__gt=now))
        if tenant is not None:
            queryset = queryset.filter(Q(tenant__isnull=True) | Q(tenant=tenant))
        else:
            queryset = queryset.filter(tenant__isnull=True)
        serializer = PlatformAnnouncementSerializer(queryset, many=True)
        return Response(serializer.data)
