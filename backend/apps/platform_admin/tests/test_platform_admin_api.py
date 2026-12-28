from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.platform_admin.models import PlatformAnnouncement
from apps.subscriptions.models import Plan, Subscription
from apps.tenants.models import Tenant


pytestmark = pytest.mark.django_db


@pytest.fixture
def tenant():
    return Tenant.objects.create(
        name="Pâtisserie API",
        slug="patisserie-api",
        email="contact@patisserie.test",
        phone="+216 22 123 456",
        status=Tenant.Status.ACTIVE,
        is_active=True,
    )


@pytest.fixture
def admin_user():
    return User.objects.create_user(
        email="platform-admin@test.tn",
        password="StrongPass123!",
        first_name="Platform",
        last_name="Admin",
        phone="+216 99 123 456",
        is_platform_admin=True,
        is_staff=True,
        is_superuser=True,
    )


@pytest.fixture
def tenant_user():
    return User.objects.create_user(
        email="tenant-user@test.tn",
        password="StrongPass123!",
        first_name="Tenant",
        last_name="User",
        phone="+216 99 123 457",
    )


@pytest.fixture
def subscription(tenant):
    plan = Plan.objects.create(
        code="pro-api",
        name={"fr": "Pro"},
        monthly_price=Decimal("99.000"),
        yearly_price=Decimal("990.000"),
        features={"pos": True},
    )
    now = timezone.now()
    return Subscription.objects.create(
        tenant=tenant,
        plan=plan,
        status=Subscription.Status.ACTIVE,
        price_at_subscription=plan.monthly_price,
        starts_at=now,
        ends_at=now + timedelta(days=30),
    )


@pytest.fixture
def client():
    return APIClient()


def _auth(client, user):
    response = client.post(
        "/api/v1/auth/login/",
        {"email": user.email, "password": "StrongPass123!"},
        format="json",
    )
    assert response.status_code == 200, response.content
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
    return client


def test_manual_payment_creates_invoice_and_tracks_refund(
    client, admin_user, subscription
):
    _auth(client, admin_user)
    settings = client.patch(
        "/api/v1/platform/settings/",
        {"settings": {"invoice_prefix": "PAT"}},
        format="json",
    )
    assert settings.status_code == 200, settings.content
    response = client.post(
        "/api/v1/platform/payments/",
        {
            "subscription": str(subscription.pk),
            "amount": "99.000",
            "method": "bank_transfer",
            "reference": "VIR-2026-01",
        },
        format="json",
    )

    assert response.status_code == 201, response.content
    payment_id = response.data["id"]
    assert response.data["status"] == "pending"

    audit_logs = client.get(
        "/api/v1/audit/audit-logs/?action=saas.payment.created"
    )
    assert audit_logs.status_code == 200, audit_logs.content
    assert any(log["entity_id"] == payment_id for log in audit_logs.data["results"])

    invoices = client.get("/api/v1/platform/invoices/")
    assert invoices.status_code == 200
    assert len(invoices.data["results"]) == 1
    invoice_id = invoices.data["results"][0]["id"]
    assert invoices.data["results"][0]["status"] == "issued"
    assert invoices.data["results"][0]["number"].startswith("PAT-")

    paid = client.post(
        f"/api/v1/platform/payments/{payment_id}/mark-paid/", format="json"
    )
    assert paid.status_code == 200, paid.content
    assert paid.data["status"] == "paid"

    invoice_response = client.get(f"/api/v1/platform/invoices/{invoice_id}/")
    assert invoice_response.data["status"] == "paid"

    refunded = client.post(
        f"/api/v1/platform/payments/{payment_id}/refund/", format="json"
    )
    assert refunded.status_code == 200, refunded.content
    assert refunded.data["status"] == "refunded"
    invoice_response = client.get(f"/api/v1/platform/invoices/{invoice_id}/")
    assert invoice_response.data["status"] == "void"


def test_tenant_user_cannot_access_platform_payments(client, tenant_user):
    _auth(client, tenant_user)
    response = client.get("/api/v1/platform/payments/")
    assert response.status_code == 403


def test_module_override_uses_plan_default_then_admin_override(
    client, admin_user, tenant, subscription
):
    _auth(client, admin_user)
    endpoint = f"/api/v1/platform/modules/?tenant={tenant.slug}"

    initial = client.get(endpoint)
    assert initial.status_code == 200
    pos = next(module for module in initial.data["modules"] if module["code"] == "pos")
    assert pos["enabled"] is True
    assert pos["overridden"] is False

    updated = client.post(
        "/api/v1/platform/modules/",
        {"tenant": tenant.slug, "module_code": "pos", "enabled": False},
        format="json",
    )
    assert updated.status_code == 200, updated.content
    pos = next(module for module in updated.data["modules"] if module["code"] == "pos")
    assert pos["enabled"] is False
    assert pos["overridden"] is True

    reset = client.delete(
        f"/api/v1/platform/modules/?tenant={tenant.slug}&module_code=pos"
    )
    assert reset.status_code == 200
    pos = next(module for module in reset.data["modules"] if module["code"] == "pos")
    assert pos["enabled"] is True


def test_platform_settings_validate_and_persist(client, admin_user):
    _auth(client, admin_user)
    response = client.patch(
        "/api/v1/platform/settings/",
        {"settings": {"maintenance_mode": True, "default_trial_days": 21}},
        format="json",
    )
    assert response.status_code == 200, response.content
    settings = {entry["key"]: entry["value"] for entry in response.data["settings"]}
    assert settings["maintenance_mode"] is True
    assert settings["default_trial_days"] == 21

    invalid = client.patch(
        "/api/v1/platform/settings/",
        {"settings": {"maintenance_mode": "not-a-boolean"}},
        format="json",
    )
    assert invalid.status_code == 400


def test_announcement_can_be_published(client, admin_user, tenant):
    _auth(client, admin_user)
    created = client.post(
        "/api/v1/platform/announcements/",
        {
            "title": "Maintenance programmée",
            "body": "La plateforme sera indisponible pendant une courte période.",
            "severity": PlatformAnnouncement.Severity.WARNING,
            "tenant": str(tenant.pk),
        },
        format="json",
    )
    assert created.status_code == 201, created.content
    announcement_id = created.data["id"]

    published = client.post(
        f"/api/v1/platform/announcements/{announcement_id}/publish/",
        format="json",
    )
    assert published.status_code == 200, published.content
    assert published.data["status"] == PlatformAnnouncement.Status.PUBLISHED


def test_published_announcements_are_scoped_to_tenant(
    client, admin_user, tenant
):
    other_tenant = Tenant.objects.create(
        name="Autre pâtisserie",
        slug="autre-patisserie",
        email="autre@patisserie.test",
        phone="+216 22 123 457",
        status=Tenant.Status.ACTIVE,
        is_active=True,
    )
    _auth(client, admin_user)
    announcement_ids = {}
    for key, target in (
        ("global", None),
        ("tenant", tenant),
        ("other", other_tenant),
    ):
        created = client.post(
            "/api/v1/platform/announcements/",
            {
                "title": f"Annonce {key}",
                "body": "Information de la plateforme.",
                "tenant": str(target.pk) if target else None,
            },
            format="json",
        )
        assert created.status_code == 201, created.content
        announcement_ids[key] = created.data["id"]
        published = client.post(
            f"/api/v1/platform/announcements/{created.data['id']}/publish/",
            format="json",
        )
        assert published.status_code == 200, published.content

    global_feed = client.get("/api/v1/platform/announcements/feed/")
    assert global_feed.status_code == 200, global_feed.content
    assert {item["id"] for item in global_feed.data} == {announcement_ids["global"]}

    tenant_client = APIClient()
    _auth(tenant_client, admin_user)
    tenant_client.credentials(
        HTTP_AUTHORIZATION=tenant_client._credentials["HTTP_AUTHORIZATION"],
        HTTP_X_TENANT_SLUG=tenant.slug,
    )
    tenant_feed = tenant_client.get("/api/v1/platform/announcements/feed/")
    assert tenant_feed.status_code == 200, tenant_feed.content
    assert {item["id"] for item in tenant_feed.data} == {
        announcement_ids["global"],
        announcement_ids["tenant"],
    }


def test_global_admin_can_read_analytics_and_audit_without_tenant(
    client, admin_user
):
    _auth(client, admin_user)
    analytics = client.get(
        "/api/v1/analytics/daily-branch-metrics/summary/"
    )
    assert analytics.status_code == 200, analytics.content
    assert analytics.data["totals"]["orders_count"] == 0

    audit_logs = client.get("/api/v1/audit/audit-logs/")
    assert audit_logs.status_code == 200, audit_logs.content


def test_tenant_user_cannot_read_announcement_for_another_tenant(
    client, tenant_user, tenant
):
    _auth(client, tenant_user)
    client.credentials(
        HTTP_AUTHORIZATION=client._credentials["HTTP_AUTHORIZATION"],
        HTTP_X_TENANT_SLUG=tenant.slug,
    )
    response = client.get("/api/v1/platform/announcements/feed/")
    assert response.status_code == 403
