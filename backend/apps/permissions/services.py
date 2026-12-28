"""
Service RBAC — cœur du contrôle d'accès.

Règles de résolution (par ordre de priorité) :
  1. `user.is_platform_admin=True` → TOUTES les permissions (bypass).
  2. Override utilisateur (`UserPermissionOverride`) — DENY > ALLOW.
  3. Rôles actifs (`UserRole.is_active=True`) → union des permissions.
  4. Sinon → refus.
"""

from typing import Optional, Set
from uuid import UUID

from django.core.cache import cache
from django.db.models import Q


_RBAC_CACHE_TTL = 300


# ---------------------------------------------------------------------------
# Permissions effectives
# ---------------------------------------------------------------------------
def get_user_permissions(
    user,
    tenant_id: Optional[UUID] = None,
    branch_id: Optional[UUID] = None,
) -> Set[str]:
    """
    Calcule l'ensemble des codes de permissions d'un user dans un périmètre.
    """
    if user is None or not getattr(user, "is_authenticated", False):
        return set()

    if getattr(user, "is_platform_admin", False) or getattr(user, "is_superuser", False):
        return _all_permission_codes()

    cache_key = _build_cache_key(user.pk, tenant_id, branch_id)
    cached = cache.get(cache_key)
    if cached is not None:
        return set(cached)

    granted = _permissions_from_roles(user, tenant_id, branch_id)

    allows, denies = _permissions_from_overrides(user, tenant_id, branch_id)
    granted |= allows
    granted -= denies

    cache.set(cache_key, list(granted), _RBAC_CACHE_TTL)
    return granted


def has_permission(
    user,
    code: str,
    tenant_id: Optional[UUID] = None,
    branch_id: Optional[UUID] = None,
) -> bool:
    """Vérifie si un user possède une permission dans un périmètre."""
    return code in get_user_permissions(user, tenant_id, branch_id)


def has_role(user, role_code: str, tenant_id) -> bool:
    """Vérifie qu'un utilisateur possède un rôle actif dans un tenant."""
    if (
        user is None
        or not getattr(user, "is_authenticated", False)
        or getattr(user, "is_platform_admin", False)
    ):
        return False

    from apps.permissions.models import UserRole

    return UserRole.objects.filter(
        user=user,
        role__code=role_code,
        tenant_id=tenant_id,
        is_active=True,
    ).exists()


def get_role_branch_ids(user, role_code: str, tenant_id):
    """Retourne les succursales attribuées à un rôle actif dans un tenant."""
    from apps.permissions.models import UserRole

    return UserRole.objects.filter(
        user=user,
        role__code=role_code,
        tenant_id=tenant_id,
        is_active=True,
        branch__isnull=False,
    ).values_list("branch_id", flat=True)


def get_accessible_tenants(user) -> "list[UUID]":
    """
    Retourne la liste des `tenant_id` pour lesquels le user a un rôle actif.
    Un `is_platform_admin` a accès à TOUS les tenants actifs.
    """
    if user is None or not getattr(user, "is_authenticated", False):
        return []

    from apps.tenants.models import Tenant

    if getattr(user, "is_platform_admin", False) or getattr(user, "is_superuser", False):
        return list(
            Tenant.objects
            .filter(is_active=True, status=Tenant.Status.ACTIVE)
            .values_list("id", flat=True)
        )

    from apps.permissions.models import UserRole

    return list(
        UserRole.objects
        .filter(
            user=user,
            is_active=True,
            tenant__isnull=False,
            tenant__is_active=True,
            tenant__status=Tenant.Status.ACTIVE,
        )
        .values_list("tenant_id", flat=True)
        .distinct()
    )


def invalidate_user_cache(user_id: UUID) -> None:
    """Invalide le cache RBAC d'un user."""
    pattern = f"rbac:perms:{user_id}:*"

    # Tentative 1 : django-redis (delete_pattern)
    try:
        cache.delete_pattern(pattern)
        return
    except AttributeError:
        pass

    # Tentative 2 : redis direct
    try:
        from django_redis import get_redis_connection
        conn = get_redis_connection("default")
        keys = conn.keys(pattern)
        if keys:
            conn.delete(*keys)
        return
    except Exception:
        pass

    # Fallback : au minimum, invalider le cache "all_codes"
    cache.delete("rbac:all_codes")


# ---------------------------------------------------------------------------
# Helpers internes
# ---------------------------------------------------------------------------
def _build_cache_key(user_pk, tenant_id, branch_id) -> str:
    t = str(tenant_id) if tenant_id else "none"
    b = str(branch_id) if branch_id else "none"
    return f"rbac:perms:{user_pk}:{t}:{b}"


def _all_permission_codes() -> Set[str]:
    cache_key = "rbac:all_codes"
    cached = cache.get(cache_key)
    if cached is not None:
        return set(cached)

    from apps.permissions.models import Permission
    codes = set(Permission.objects.values_list("code", flat=True))
    cache.set(cache_key, list(codes), _RBAC_CACHE_TTL)
    return codes


def _permissions_from_roles(user, tenant_id, branch_id) -> Set[str]:
    """Union des permissions accordées par les rôles actifs."""
    from apps.permissions.models import UserRole

    qs = UserRole.objects.filter(user=user, is_active=True)

    if branch_id is not None:
        qs = qs.filter(_q_branch_or_tenant(tenant_id, branch_id))
    elif tenant_id is not None:
        qs = qs.filter(tenant_id=tenant_id)
    else:
        qs = qs.filter(tenant_id__isnull=True, branch_id__isnull=True)

    return set(
        qs.values_list("role__permissions__code", flat=True)
    ) - {None}


def _permissions_from_overrides(user, tenant_id, branch_id):
    """Sépare les overrides ALLOW et DENY pour un périmètre."""
    from apps.permissions.models import UserPermissionOverride

    qs = UserPermissionOverride.objects.filter(user=user)

    if branch_id is not None:
        qs = qs.filter(_q_branch_or_tenant(tenant_id, branch_id))
    elif tenant_id is not None:
        qs = qs.filter(tenant_id=tenant_id)
    else:
        qs = qs.none()

    allows, denies = set(), set()
    for override in qs.select_related("permission"):
        if override.effect == UserPermissionOverride.Effect.DENY:
            denies.add(override.permission.code)
        else:
            allows.add(override.permission.code)
    return allows, denies


def _q_branch_or_tenant(tenant_id, branch_id) -> Q:
    """Q() pour `branch_id=branch_id OR (branch_id IS NULL AND tenant_id=tenant_id)`."""
    return Q(branch_id=branch_id) | Q(
        branch_id__isnull=True, tenant_id=tenant_id
    )