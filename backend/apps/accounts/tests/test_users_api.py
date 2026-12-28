"""Tests API utilisateurs — CRUD + protections."""

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.branches.models import Branch
from apps.core.models import tenant_context
from apps.permissions.models import Role, UserRole
from apps.tenants.models import Tenant


pytestmark = pytest.mark.django_db


@pytest.fixture
def tenant():
    return Tenant.objects.create(
        name="T", slug="t-accounts",
        email="t@x.tn", phone="+216 22 300 300",
        status=Tenant.Status.ACTIVE, is_active=True,
    )


@pytest.fixture
def admin_user(tenant):
    """Un platform admin (voit tous les users)."""
    return User.objects.create_user(
        email="super@x.tn", password="secret123",
        first_name="Super", last_name="Admin",
        phone="+216 99 300 001",
        is_platform_admin=True,
        is_staff=True,
        is_superuser=True,
    )


@pytest.fixture
def owner_user(tenant):
    """Un owner tenant-scopé (voit les users de son tenant)."""
    u = User.objects.create_user(
        email="owner@x.tn", password="secret123",
        first_name="Owner", last_name="A",
        phone="+216 99 300 002",
    )
    role = Role.objects.get(code="BUSINESS_OWNER", is_system=True)
    UserRole.objects.create(user=u, role=role, tenant=tenant, is_active=True)
    return u


@pytest.fixture
def other_user(tenant):
    """Un user sans rôle — invisible pour owner_user."""
    return User.objects.create_user(
        email="other@x.tn", password="secret123",
        first_name="Other", last_name="B",
        phone="+216 99 300 003",
    )


@pytest.fixture
def client():
    return APIClient()


def _auth(client, user, tenant_slug):
    resp = client.post(
        "/api/v1/auth/login/",
        {"email": user.email, "password": "secret123"},
        format="json",
    )
    assert resp.status_code == 200, resp.content
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {resp.data['access']}")
    client.defaults["HTTP_X_TENANT_SLUG"] = tenant_slug
    return client


class TestUserCRUD:

    def test_list_users_platform_admin_sees_all(
        self, client, admin_user, tenant, owner_user, other_user,
    ):
        tenant_role = Role.objects.get(code="BUSINESS_OWNER", is_system=True)
        UserRole.objects.create(
            user=other_user,
            role=tenant_role,
            tenant=tenant,
            is_active=True,
        )
        _auth(client, admin_user, tenant.slug)
        resp = client.get("/api/v1/crm/users/")
        assert resp.status_code == 200
        users = {u["email"]: u for u in resp.data["results"]}
        emails = users.keys()
        # Voit owner ET other (platform_admin)
        assert "owner@x.tn" in emails
        assert "other@x.tn" in emails
        assert users["other@x.tn"]["roles"][0]["code"] == "BUSINESS_OWNER"
        assert users["other@x.tn"]["roles"][0]["tenant"] == tenant.slug
        assert users["super@x.tn"]["is_platform_admin"] is True

    def test_list_users_owner_sees_only_tenant(
        self, client, owner_user, tenant, other_user,
    ):
        _auth(client, owner_user, tenant.slug)
        resp = client.get("/api/v1/crm/users/")
        assert resp.status_code == 200
        emails = [u["email"] for u in resp.data["results"]]
        # Voit self + users avec rôle, PAS other_user
        assert "owner@x.tn" in emails
        assert "other@x.tn" not in emails
        owner = next(u for u in resp.data["results"] if u["email"] == "owner@x.tn")
        assert owner["roles"][0]["code"] == "BUSINESS_OWNER"

    def test_create_user_forces_non_admin_flags(
        self, client, owner_user, tenant,
    ):
        """Un user créé via API ne peut JAMAIS être superuser/platform_admin."""
        _auth(client, owner_user, tenant.slug)
        resp = client.post(
            "/api/v1/crm/users/",
            {
                "email": "new@x.tn",
                "first_name": "New",
                "last_name": "User",
                "phone": "+216 99 300 100",
                "password": "Str0ng!Pass2025",
            },
            format="json",
        )
        assert resp.status_code == 201, resp.content
        created = User.objects.get(email="new@x.tn")
        assert created.is_staff is False
        assert created.is_superuser is False
        assert created.is_platform_admin is False
        assert created.is_verified is False

    def test_me_endpoint(self, client, owner_user, tenant):
        _auth(client, owner_user, tenant.slug)
        resp = client.get("/api/v1/crm/users/me/")
        assert resp.status_code == 200
        assert resp.data["email"] == "owner@x.tn"

    def test_auth_payload_includes_active_tenant_roles(self, client, owner_user, tenant):
        response = client.post(
            "/api/v1/auth/login/",
            {"email": owner_user.email, "password": "secret123"},
            format="json",
        )

        assert response.status_code == 200
        assert response.data["user"]["roles"] == [
            {
                "code": "BUSINESS_OWNER",
                "name": Role.objects.get(code="BUSINESS_OWNER", is_system=True).name,
                "scope": "tenant",
                "tenant_id": str(tenant.id),
                "tenant_slug": tenant.slug,
                "branch_id": None,
                "branch_code": None,
                "branch_name": None,
            }
        ]

    def test_auth_payload_includes_assigned_branch_details(self, client, tenant):
        branch = Branch.objects.create(
            tenant=tenant,
            name={"fr": "Lac 2"},
            code="LAC-02",
            phone="+216 22 300 400",
            governorate="tunis",
            city="Tunis",
            address_line="Rue du Lac",
        )
        cashier = User.objects.create_user(
            email="cashier@x.tn",
            password="secret123",
            first_name="Cashier",
            last_name="A",
            phone="+216 99 300 004",
        )
        role = Role.objects.get(code="CASHIER", is_system=True)
        UserRole.objects.create(
            user=cashier,
            role=role,
            tenant=tenant,
            branch=branch,
            is_active=True,
        )

        response = client.post(
            "/api/v1/auth/login/",
            {"email": cashier.email, "password": "secret123"},
            format="json",
        )

        assert response.status_code == 200
        assignment = response.data["user"]["roles"][0]
        assert assignment["branch_id"] == str(branch.id)
        assert assignment["branch_code"] == "LAC-02"
        assert assignment["branch_name"] == {"fr": "Lac 2"}

    def test_change_password_self(self, client, owner_user, tenant):
        _auth(client, owner_user, tenant.slug)
        resp = client.post(
            f"/api/v1/crm/users/{owner_user.pk}/change-password/",
            {
                "old_password": "secret123",
                "new_password": "N3w!Str0ng2025",
            },
            format="json",
        )
        assert resp.status_code == 200, resp.content
        owner_user.refresh_from_db()
        assert owner_user.check_password("N3w!Str0ng2025")

    def test_change_password_wrong_old(self, client, owner_user, tenant):
        _auth(client, owner_user, tenant.slug)
        resp = client.post(
            f"/api/v1/crm/users/{owner_user.pk}/change-password/",
            {
                "old_password": "wrong",
                "new_password": "N3w!Str0ng2025",
            },
            format="json",
        )
        assert resp.status_code == 400

    def test_unauthenticated_rejected(self, client):
        resp = client.get("/api/v1/crm/users/")
        assert resp.status_code == 401