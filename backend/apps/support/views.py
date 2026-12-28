"""ViewSets SupportTicket et TicketMessage."""

from rest_framework import viewsets
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated

from apps.api.permissions import HasRBACPermission, HasTenantAccess
from apps.permissions.services import has_role

from .models import SupportTicket, TicketMessage
from .serializers import (
    SupportTicketListSerializer,
    SupportTicketSerializer,
    TicketMessageListSerializer,
    TicketMessageSerializer,
)


# ---------------------------------------------------------------------------
# SupportTicket
# ---------------------------------------------------------------------------
class SupportTicketViewSet(viewsets.ModelViewSet):
    """
    /api/v1/support/tickets/

    CRUD sur les tickets d'assistance + isolation tenant manuelle
    (`SupportTicket` hérite de `BaseModel`, pas de `TenantAwareModel`).

    Permissions :
      - `support.view`   : list / retrieve
      - `support.manage` : create / update / delete
    """

    permission_classes = [IsAuthenticated, HasTenantAccess, HasRBACPermission]
    filterset_fields = ("status", "priority", "category", "assigned_to")
    ordering_fields = ("created_at", "last_message_at", "priority")
    ordering = ("-last_message_at", "-created_at")

    @property
    def required_permission(self):
        mapping = {
            "list": "support.view",
            "retrieve": "support.view",
            "create": "support.create",
            "update": "support.manage",
            "partial_update": "support.manage",
            "destroy": "support.manage",
        }
        return mapping.get(self.action, "support.view")

    def get_serializer_class(self):
        if self.action == "list":
            return SupportTicketListSerializer
        return SupportTicketSerializer

    def get_queryset(self):
        tenant = getattr(self.request, "tenant", None)
        qs = SupportTicket.objects.select_related(
            "tenant", "branch", "created_by", "assigned_to"
        )
        if getattr(self.request.user, "is_platform_admin", False):
            tenant_id = self.request.query_params.get("tenant")
            if tenant_id:
                qs = qs.filter(tenant_id=tenant_id)
        elif tenant is not None:
            qs = qs.filter(tenant=tenant)
        else:
            qs = qs.none()
        if tenant and has_role(self.request.user, "CUSTOMER", tenant.id):
            qs = qs.filter(created_by=self.request.user)
        return qs

    def perform_create(self, serializer):
        tenant = getattr(self.request, "tenant", None)
        if tenant and has_role(self.request.user, "CUSTOMER", tenant.id):
            serializer.save(status=SupportTicket.Status.OPEN, assigned_to=None)
            return
        serializer.save()


# ---------------------------------------------------------------------------
# TicketMessage
# ---------------------------------------------------------------------------
class TicketMessageViewSet(viewsets.ModelViewSet):
    """
    /api/v1/support/ticket-messages/

    CRUD sur les messages (le `ticket` est scoped au tenant courant).

    Permissions :
      - `support.view`   : list / retrieve
      - `support.manage` : create / update / delete
    """

    permission_classes = [IsAuthenticated, HasTenantAccess, HasRBACPermission]
    filterset_fields = ("ticket", "is_internal_note")
    ordering_fields = ("created_at",)
    ordering = ("created_at",)

    @property
    def required_permission(self):
        mapping = {
            "list": "support.view",
            "retrieve": "support.view",
            "create": "support.create",
            "update": "support.manage",
            "partial_update": "support.manage",
            "destroy": "support.manage",
        }
        return mapping.get(self.action, "support.view")

    def get_serializer_class(self):
        if self.action == "list":
            return TicketMessageListSerializer
        return TicketMessageSerializer

    def get_queryset(self):
        # FIX: isolation via ticket__tenant (BaseModel non tenant-aware).
        tenant = getattr(self.request, "tenant", None)
        qs = TicketMessage.objects.select_related("ticket", "sender")
        if getattr(self.request.user, "is_platform_admin", False):
            tenant_id = self.request.query_params.get("tenant")
            if tenant_id:
                qs = qs.filter(ticket__tenant_id=tenant_id)
        elif tenant is not None:
            qs = qs.filter(ticket__tenant=tenant)
        else:
            qs = qs.none()
        if tenant and has_role(self.request.user, "CUSTOMER", tenant.id):
            qs = qs.filter(ticket__created_by=self.request.user)
        return qs

    def perform_create(self, serializer):
        tenant = getattr(self.request, "tenant", None)
        if tenant and has_role(self.request.user, "CUSTOMER", tenant.id):
            ticket = serializer.validated_data["ticket"]
            if ticket.created_by_id != self.request.user.id:
                raise NotFound("Ticket introuvable.")
            if serializer.validated_data.get("is_internal_note"):
                raise ValidationError(
                    {"is_internal_note": "Un client ne peut pas envoyer une note interne."}
                )
            serializer.save(is_internal_note=False)
            return
        serializer.save()