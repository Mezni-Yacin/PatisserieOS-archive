"""Vues d'authentification — login / refresh / me / register / reset / verify."""

import secrets

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.cache import cache
from django.core.mail import send_mail
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

from rest_framework import status
from rest_framework.decorators import (
    api_view,
    authentication_classes,
    permission_classes,
    throttle_classes,
)
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.tokens import RefreshToken

from apps.permissions.services import get_accessible_tenants


# --------------------------------------------------------------------------- #
#  Helpers                                                                    #
# --------------------------------------------------------------------------- #
VERIFICATION_TTL = 60 * 60 * 24  # 24 heures


def _build_user_payload(user):
    accessible = get_accessible_tenants(user)
    from apps.permissions.models import UserRole

    role_assignments = (
        UserRole.objects.filter(user=user, is_active=True)
        .select_related("role", "tenant", "branch")
        .order_by("tenant__name", "role__code")
    )
    return {
        "id": str(user.id),
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "full_name": user.full_name,
        "phone": user.phone,
        "preferred_language": user.preferred_language,
        "is_platform_admin": user.is_platform_admin,
        "accessible_tenant_ids": [str(t) for t in accessible],
        "roles": [
            {
                "code": assignment.role.code,
                "name": assignment.role.name,
                "scope": assignment.role.scope,
                "tenant_id": str(assignment.tenant_id) if assignment.tenant_id else None,
                "tenant_slug": assignment.tenant.slug if assignment.tenant_id else None,
                "branch_id": str(assignment.branch_id) if assignment.branch_id else None,
                "branch_code": assignment.branch.code if assignment.branch_id else None,
                "branch_name": assignment.branch.name if assignment.branch_id else None,
            }
            for assignment in role_assignments
        ],
    }


def _send_verification_email(user, token):
    """Envoie l'email de vérification de compte."""
    verify_url = f"{settings.FRONTEND_URL}/verify-email/{token}/"
    send_mail(
        subject="Vérifiez votre compte — PatisserieOS",
        message=(
            f"Bonjour {user.first_name},\n\n"
            f"Confirmez votre adresse email en cliquant sur ce lien :\n"
            f"{verify_url}\n\n"
            f"Ce lien expire dans 24 heures."
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=False,
    )


# --------------------------------------------------------------------------- #
#  Login / Refresh / Me                                                       #
# --------------------------------------------------------------------------- #
@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([ScopedRateThrottle])
def login_view(request):
    """POST /api/v1/auth/login/ — Body: {"email", "password"}"""
    login_view.throttle_scope = "auth"

    email = (request.data.get("email") or "").strip().lower()
    password = request.data.get("password") or ""

    if not email or not password:
        return Response(
            {"error": "Email et mot de passe requis."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = authenticate(request, username=email, password=password)
    if user is None:
        return Response(
            {"error": "Identifiants invalides."},
            status=status.HTTP_401_UNAUTHORIZED,
        )
    if not user.is_active:
        return Response(
            {"error": "Compte désactivé."},
            status=status.HTTP_403_FORBIDDEN,
        )

    refresh = RefreshToken.for_user(user)
    refresh["email"] = user.email
    refresh["is_platform_admin"] = user.is_platform_admin

    return Response(
        {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": _build_user_payload(user),
        }
    )


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def refresh_view(request):
    """POST /api/v1/auth/refresh/ — Body: {"refresh": "<token>"}"""
    from rest_framework_simplejwt.serializers import TokenRefreshSerializer

    serializer = TokenRefreshSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    return Response(serializer.validated_data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def me_view(request):
    """GET /api/v1/auth/me/ — profil de l'utilisateur connecté."""
    return Response(_build_user_payload(request.user))


# --------------------------------------------------------------------------- #
#  Register                                                                   #
# --------------------------------------------------------------------------- #
@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def register_view(request):
    """POST /api/v1/auth/register/"""
    from apps.accounts.serializers import UserCreateSerializer

    serializer = UserCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.save()

    refresh = RefreshToken.for_user(user)
    return Response(
        {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": _build_user_payload(user),
        },
        status=status.HTTP_201_CREATED,
    )


# --------------------------------------------------------------------------- #
#  Password reset                                                             #
# --------------------------------------------------------------------------- #
@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([ScopedRateThrottle])
def password_reset_request_view(request):
    """POST /api/v1/auth/password-reset/ — Body: {"email"}"""
    password_reset_request_view.throttle_scope = "auth"

    email = (request.data.get("email") or "").strip().lower()
    if not email:
        return Response(
            {"error": "Email requis."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    User = get_user_model()
    try:
        user = User.objects.get(email=email, is_active=True)
    except User.DoesNotExist:
        # Anti-énumération : ne pas révéler si l'email existe
        return Response({"status": "ok"})

    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    reset_url = f"{settings.FRONTEND_URL}/reset-password/{uid}/{token}/"

    send_mail(
        subject="Réinitialisation de votre mot de passe — PatisserieOS",
        message=(
            f"Bonjour {user.first_name},\n\n"
            f"Cliquez sur ce lien pour réinitialiser votre mot de passe :\n"
            f"{reset_url}\n\n"
            f"Ce lien expire dans 24 heures.\n"
            f"Si vous n'êtes pas à l'origine de cette demande, ignorez cet email."
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=False,
    )

    return Response({"status": "ok"})


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def password_reset_confirm_view(request):
    """POST /api/v1/auth/password-reset/confirm/ — Body: {uid, token, new_password}"""
    uid = request.data.get("uid")
    token = request.data.get("token")
    new_password = request.data.get("new_password") or ""

    if not all([uid, token, new_password]):
        return Response(
            {"error": "uid, token et new_password requis."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    User = get_user_model()
    try:
        user_id = force_str(urlsafe_base64_decode(uid))
        user = User.objects.get(pk=user_id)
    except (TypeError, ValueError, OverflowError, User.DoesNotExist):
        return Response(
            {"error": "Lien invalide."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if not default_token_generator.check_token(user, token):
        return Response(
            {"error": "Lien expiré ou invalide."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    from django.contrib.auth.password_validation import validate_password
    from django.core.exceptions import ValidationError as DjangoValidationError

    try:
        validate_password(new_password, user=user)
    except DjangoValidationError as exc:
        return Response(
            {"error": list(exc.messages)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user.set_password(new_password)
    user.save(update_fields=["password", "updated_at"])

    return Response({"status": "ok"})


# --------------------------------------------------------------------------- #
#  Email verification                                                         #
# --------------------------------------------------------------------------- #
@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([ScopedRateThrottle])
def resend_verification_view(request):
    """POST /api/v1/auth/verify-email/resend/ — Body: {"email"}"""
    resend_verification_view.throttle_scope = "auth"

    email = (request.data.get("email") or "").strip().lower()
    if not email:
        return Response({"error": "Email requis."}, status=400)

    User = get_user_model()
    try:
        user = User.objects.get(email=email, is_active=True)
    except User.DoesNotExist:
        return Response({"status": "ok"})  # anti-énumération

    if user.is_verified:
        return Response({"status": "already_verified"})

    token = secrets.token_urlsafe(32)
    cache.set(f"verify_email:{token}", str(user.pk), VERIFICATION_TTL)
    _send_verification_email(user, token)

    return Response({"status": "ok"})


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def verify_email_view(request):
    """POST /api/v1/auth/verify-email/ — Body: {"token"}"""
    token = (request.data.get("token") or "").strip()
    if not token:
        return Response({"error": "Token requis."}, status=400)

    user_id = cache.get(f"verify_email:{token}")
    if not user_id:
        return Response(
            {"error": "Lien invalide ou expiré."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    User = get_user_model()
    try:
        user = User.objects.get(pk=user_id)
    except User.DoesNotExist:
        return Response({"error": "Utilisateur introuvable."}, status=400)

    if not user.is_verified:
        user.is_verified = True
        user.save(update_fields=["is_verified", "updated_at"])

    cache.delete(f"verify_email:{token}")
    return Response({"status": "ok", "message": "Email vérifié."})


from apps.tenants.models import Tenant


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def my_tenants_view(request):
    """
    GET /api/v1/auth/my-tenants/
    Retourne la liste des tenants accessibles par l'utilisateur connecté.
    """
    user = request.user

    if getattr(user, "is_platform_admin", False):
        tenants = Tenant.objects.filter(is_active=True).order_by("name")
    else:
        tenant_ids = get_accessible_tenants(user)
        tenants = Tenant.objects.filter(
            id__in=tenant_ids, is_active=True
        ).order_by("name")

    return Response(
        {
            "tenants": [
                {
                    "id": str(t.id),
                    "name": t.name,
                    "slug": t.slug,
                    "default_currency": t.default_currency,
                    "default_language": t.default_language,
                    "status": t.status,
                }
                for t in tenants
            ]
        }
    )