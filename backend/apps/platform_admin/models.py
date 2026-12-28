import uuid
from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from apps.core.models import BaseModel


PLATFORM_MODULES = (
    ("orders", "Commandes"),
    ("pos", "Caisse"),
    ("inventory", "Gestion des stocks"),
    ("deliveries", "Livraison"),
    ("loyalty", "Fidélité"),
    ("analytics", "Statistiques"),
    ("support", "Support"),
    ("online_store", "Boutique en ligne"),
    ("marketing", "Marketing"),
    ("employees", "Gestion des employés"),
    ("qr_menu", "Menu QR"),
    ("reports", "Rapports"),
)


class SaaSPayment(BaseModel):
    class Method(models.TextChoices):
        BANK_TRANSFER = "bank_transfer", _("Virement bancaire")
        CASH = "cash", _("Espèces")
        CARD = "card", _("Carte (confirmée hors plateforme)")
        OTHER = "other", _("Autre")

    class Status(models.TextChoices):
        PENDING = "pending", _("En attente")
        PAID = "paid", _("Payé")
        FAILED = "failed", _("Échoué")
        REFUNDED = "refunded", _("Remboursé")

    tenant = models.ForeignKey(
        "tenants.Tenant", on_delete=models.PROTECT, related_name="saas_payments"
    )
    subscription = models.ForeignKey(
        "subscriptions.Subscription",
        on_delete=models.PROTECT,
        related_name="saas_payments",
    )
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=3,
        validators=[MinValueValidator(Decimal("0.001"))],
    )
    currency = models.CharField(max_length=3, default="TND")
    method = models.CharField(max_length=20, choices=Method.choices)
    status = models.CharField(
        max_length=12, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    reference = models.CharField(max_length=100, blank=True)
    notes = models.CharField(max_length=1000, blank=True)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="recorded_saas_payments",
    )
    paid_at = models.DateTimeField(null=True, blank=True)
    refunded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ("-created_at",)
        indexes = [models.Index(fields=["tenant", "status", "created_at"])]

    def clean(self):
        super().clean()
        if self.subscription_id and self.tenant_id != self.subscription.tenant_id:
            raise ValidationError(
                {"subscription": _("L'abonnement n'appartient pas à cette entreprise.")}
            )
        if self.status == self.Status.PAID and not self.paid_at:
            raise ValidationError({"paid_at": _("La date de paiement est obligatoire.")})
        if self.status == self.Status.REFUNDED and not self.refunded_at:
            raise ValidationError(
                {"refunded_at": _("La date de remboursement est obligatoire.")}
            )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)


class SaaSInvoice(BaseModel):
    class Status(models.TextChoices):
        ISSUED = "issued", _("Émise")
        PAID = "paid", _("Payée")
        VOID = "void", _("Annulée")

    number = models.CharField(max_length=40, unique=True, editable=False)
    tenant = models.ForeignKey(
        "tenants.Tenant", on_delete=models.PROTECT, related_name="saas_invoices"
    )
    subscription = models.ForeignKey(
        "subscriptions.Subscription",
        on_delete=models.PROTECT,
        related_name="saas_invoices",
    )
    payment = models.OneToOneField(
        SaaSPayment, on_delete=models.PROTECT, related_name="invoice"
    )
    amount = models.DecimalField(max_digits=12, decimal_places=3)
    currency = models.CharField(max_length=3)
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.ISSUED, db_index=True
    )
    issued_at = models.DateTimeField(default=timezone.now)
    due_at = models.DateTimeField()
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ("-issued_at",)
        indexes = [models.Index(fields=["tenant", "status", "issued_at"])]

    def clean(self):
        super().clean()
        if self.payment_id:
            if self.tenant_id != self.payment.tenant_id:
                raise ValidationError({"payment": _("Le paiement appartient à une autre entreprise.")})
            if self.subscription_id != self.payment.subscription_id:
                raise ValidationError({"subscription": _("L'abonnement doit correspondre au paiement.")})
            if self.amount != self.payment.amount or self.currency != self.payment.currency:
                raise ValidationError({"amount": _("Les montants de la facture et du paiement doivent correspondre.")})
        if self.status == self.Status.PAID and not self.paid_at:
            raise ValidationError({"paid_at": _("La date de paiement est obligatoire.")})

    def save(self, *args, **kwargs):
        if not self.number:
            date_prefix = timezone.localdate().strftime("%Y%m")
            prefix_setting = PlatformSetting.objects.filter(
                key=PlatformSetting.Key.INVOICE_PREFIX
            ).first()
            prefix = prefix_setting.value if prefix_setting else "POS"
            self.number = f"{prefix}-{date_prefix}-{uuid.uuid4().hex[:8].upper()}"
        self.full_clean()
        super().save(*args, **kwargs)


class TenantModuleOverride(BaseModel):
    tenant = models.ForeignKey(
        "tenants.Tenant", on_delete=models.CASCADE, related_name="module_overrides"
    )
    module_code = models.CharField(max_length=40)
    enabled = models.BooleanField()
    note = models.CharField(max_length=500, blank=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="updated_module_overrides",
    )

    class Meta:
        ordering = ("module_code",)
        constraints = [
            models.UniqueConstraint(
                fields=("tenant", "module_code"), name="unique_tenant_module_override"
            )
        ]

    def clean(self):
        super().clean()
        allowed_codes = {code for code, _ in PLATFORM_MODULES}
        if self.module_code not in allowed_codes:
            raise ValidationError({"module_code": _("Module inconnu.")})


class PlatformSetting(BaseModel):
    class Key(models.TextChoices):
        PLATFORM_NAME = "platform_name", _("Nom de la plateforme")
        SUPPORT_EMAIL = "support_email", _("Email du support")
        SUPPORT_PHONE = "support_phone", _("Téléphone du support")
        DEFAULT_TRIAL_DAYS = "default_trial_days", _("Durée d'essai par défaut")
        MAINTENANCE_MODE = "maintenance_mode", _("Mode maintenance")
        DEFAULT_CURRENCY = "default_currency", _("Devise par défaut")
        INVOICE_PREFIX = "invoice_prefix", _("Préfixe des factures")

    key = models.CharField(max_length=40, choices=Key.choices, unique=True)
    value = models.JSONField()
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="updated_platform_settings",
    )

    class Meta:
        ordering = ("key",)


class PlatformAnnouncement(BaseModel):
    class Severity(models.TextChoices):
        INFO = "info", _("Information")
        WARNING = "warning", _("Avertissement")
        CRITICAL = "critical", _("Critique")

    class Status(models.TextChoices):
        DRAFT = "draft", _("Brouillon")
        PUBLISHED = "published", _("Publiée")
        ARCHIVED = "archived", _("Archivée")

    title = models.CharField(max_length=160)
    body = models.TextField(max_length=5000)
    severity = models.CharField(
        max_length=10, choices=Severity.choices, default=Severity.INFO
    )
    status = models.CharField(
        max_length=12, choices=Status.choices, default=Status.DRAFT, db_index=True
    )
    tenant = models.ForeignKey(
        "tenants.Tenant",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="platform_announcements",
    )
    starts_at = models.DateTimeField(default=timezone.now)
    ends_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="created_platform_announcements",
    )

    class Meta:
        ordering = ("-created_at",)

    def clean(self):
        super().clean()
        if self.ends_at and self.starts_at and self.ends_at <= self.starts_at:
            raise ValidationError({"ends_at": _("La fin doit être postérieure au début.")})
