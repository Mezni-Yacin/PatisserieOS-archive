"""ViewSets ProductionStatus et ProductionTask."""

from django.utils import timezone
from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.api.permissions import HasRBACPermission, HasTenantAccess
from apps.permissions.models import UserRole
from apps.permissions.services import get_role_branch_ids, has_role

from .models import ProductionStatus, ProductionTask
from .serializers import (
    AssignTaskSerializer,
    ProductionStatusListSerializer,
    ProductionStatusSerializer,
    ProductionTaskListSerializer,
    ProductionTaskSerializer,
    UpdateTaskStatusSerializer,
)


# ---------------------------------------------------------------------------
# ProductionStatus
# ---------------------------------------------------------------------------
class ProductionStatusViewSet(viewsets.ModelViewSet):
    """
    /api/v1/ops/production-statuses/

    CRUD sur les statuts du workflow KDS.
    Permissions :
      - `production.view` : list/retrieve
      - `production.manage_statuses` : create/update/delete
    """

    permission_classes = [IsAuthenticated, HasTenantAccess, HasRBACPermission]
    search_fields = ("code", "name")
    filterset_fields = ("is_initial", "is_final")
    ordering_fields = ("sort_order", "created_at")
    ordering = ("sort_order", "created_at")

    @property
    def required_permission(self):
        mapping = {
            "list": "production.view",
            "retrieve": "production.view",
            "create": "production.manage_statuses",
            "update": "production.manage_statuses",
            "partial_update": "production.manage_statuses",
            "destroy": "production.manage_statuses",
        }
        return mapping.get(self.action, "production.view")

    def get_serializer_class(self):
        if self.action == "list":
            return ProductionStatusListSerializer
        return ProductionStatusSerializer

    def get_queryset(self):
        return ProductionStatus.objects.all()


# ---------------------------------------------------------------------------
# ProductionTask
# ---------------------------------------------------------------------------
class ProductionTaskViewSet(viewsets.ModelViewSet):
    """
    /api/v1/ops/production-tasks/

    - `list`/`retrieve` : tâches du tenant
    - `create` : créer une tâche (auto-branch depuis order, auto-status initial)
    - `assign` : assigner un chef
    - `update_status` : changer le statut (gère started_at / completed_at)
    """

    permission_classes = [IsAuthenticated, HasTenantAccess, HasRBACPermission]
    search_fields = (
        "product__slug", "order__order_number", "assigned_chef__email",
    )
    filterset_fields = (
        "status", "priority", "branch", "assigned_chef", "order",
    )
    ordering_fields = ("due_at", "created_at", "priority")
    ordering = ("-created_at",)

    @property
    def required_permission(self):
        tenant = getattr(self.request, "tenant", None)
        if (
            self.action in {"update", "partial_update", "destroy"}
            and tenant
            and has_role(self.request.user, "PASTRY_CHEF", tenant.id)
        ):
            return "production.assign"

        mapping = {
            "list": "production.view",
            "retrieve": "production.view",
            "create": "production.create",
            "update": "production.create",
            "partial_update": "production.create",
            "destroy": "production.manage_statuses",
            "assign": "production.assign",
            "eligible_chefs": "production.assign",
            "update_status": "production.update_status",
        }
        return mapping.get(self.action, "production.view")

    def get_serializer_class(self):
        if self.action == "list":
            return ProductionTaskListSerializer
        if self.action == "assign":
            return AssignTaskSerializer
        if self.action == "update_status":
            return UpdateTaskStatusSerializer
        return ProductionTaskSerializer

    def get_queryset(self):
        queryset = ProductionTask.objects.select_related(
            "branch", "order", "product", "variant", "status", "assigned_chef"
        ).all()
        tenant = getattr(self.request, "tenant", None)
        if tenant and has_role(
            self.request.user, "STORE_MANAGER", tenant.id
        ):
            queryset = queryset.filter(
                branch_id__in=get_role_branch_ids(
                    self.request.user, "STORE_MANAGER", tenant.id
                )
            )
        elif tenant and has_role(
            self.request.user, "PASTRY_CHEF", tenant.id
        ):
            queryset = queryset.filter(
                branch_id__in=get_role_branch_ids(
                    self.request.user, "PASTRY_CHEF", tenant.id
                )
            ).filter(
                Q(assigned_chef=self.request.user)
                | Q(assigned_chef__isnull=True)
            )
        return queryset

    def perform_create(self, serializer):
        tenant = getattr(self.request, "tenant", None)
        if tenant and has_role(
            self.request.user, "STORE_MANAGER", tenant.id
        ):
            branch = serializer.validated_data.get("branch")
            order = serializer.validated_data.get("order")
            if branch is None and order is not None:
                branch = order.branch
            allowed_branch_ids = get_role_branch_ids(
                self.request.user, "STORE_MANAGER", tenant.id
            )
            if branch is None or branch.id not in allowed_branch_ids:
                raise ValidationError(
                    {"branch": "La tâche doit être liée à l’une de vos succursales."}
                )
            assigned_chef = serializer.validated_data.get("assigned_chef")
            if assigned_chef and not UserRole.objects.filter(
                user=assigned_chef,
                role__code="PASTRY_CHEF",
                tenant_id=tenant.id,
                branch_id=branch.id,
                is_active=True,
            ).exists():
                raise ValidationError(
                    {"assigned_chef": "Le chef doit être affecté à cette succursale."}
                )
            serializer.save(branch=branch)
            return
        if tenant and has_role(
            self.request.user, "PASTRY_CHEF", tenant.id
        ):
            branch = serializer.validated_data.get("branch")
            order = serializer.validated_data.get("order")
            if branch is None and order is not None:
                branch = order.branch
            allowed_branch_ids = get_role_branch_ids(
                self.request.user, "PASTRY_CHEF", tenant.id
            )
            if branch is None or branch.id not in allowed_branch_ids:
                raise ValidationError(
                    {"branch": "La tâche doit être liée à l’une de vos succursales."}
                )
            assigned_chef = serializer.validated_data.get("assigned_chef")
            if assigned_chef and assigned_chef != self.request.user:
                raise ValidationError(
                    {"assigned_chef": "Vous ne pouvez pas assigner une tâche à un autre chef."}
                )
            serializer.save(branch=branch, assigned_chef=self.request.user)
            return
        serializer.save()

    # ------------------------------------------------------------------ #
    #  Actions
    # ------------------------------------------------------------------ #
    @action(detail=False, methods=["get"], url_path="eligible-chefs")
    def eligible_chefs(self, request):
        tenant = getattr(request, "tenant", None)
        branch_id = request.query_params.get("branch")
        if tenant and has_role(request.user, "STORE_MANAGER", tenant.id):
            allowed_branch_ids = get_role_branch_ids(
                request.user, "STORE_MANAGER", tenant.id
            )
            if not branch_id or not allowed_branch_ids.filter(
                branch_id=branch_id
            ).exists():
                raise ValidationError({"branch": "Succursale non autorisée."})
        else:
            raise PermissionDenied(
                {"detail": "Cette liste est réservée aux gérants de succursale."}
            )

        chefs = UserRole.objects.filter(
            role__code="PASTRY_CHEF",
            tenant_id=tenant.id,
            branch_id=branch_id,
            is_active=True,
            user__is_active=True,
        ).select_related("user")
        return Response([
            {
                "id": str(assignment.user_id),
                "email": assignment.user.email,
                "name": assignment.user.full_name,
            }
            for assignment in chefs
        ])

    @action(detail=True, methods=["post"])
    def assign(self, request, pk=None):
        """POST /api/v1/ops/production-tasks/{id}/assign/"""
        task = self.get_object()
        serializer = AssignTaskSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        tenant = getattr(request, "tenant", None)
        chef = serializer.validated_data["chef"]
        if tenant and has_role(request.user, "STORE_MANAGER", tenant.id):
            if not UserRole.objects.filter(
                user=chef,
                role__code="PASTRY_CHEF",
                tenant_id=tenant.id,
                branch_id=task.branch_id,
                is_active=True,
            ).exists():
                raise ValidationError(
                    {"chef": "Le chef doit être affecté à cette succursale."}
                )

        task.assigned_chef = chef
        task.save()

        return Response(
            ProductionTaskSerializer(task, context={"request": request}).data
        )

    @action(detail=True, methods=["post"], url_path="update-status")
    def update_status(self, request, pk=None):
        """
        POST /api/v1/ops/production-tasks/{id}/update-status/

        Body : {"status": "<uuid>"}

        Gère automatiquement `started_at` / `completed_at` selon les
        drapeaux `is_initial` / `is_final` du nouveau statut :
          - passage vers `is_final` → `completed_at = now` (+ `started_at` si absent)
          - passage vers `is_initial` → `started_at = None`, `completed_at = None`
          - passage vers un statut intermédiaire → `completed_at = None`
        """
        task = self.get_object()
        serializer = UpdateTaskStatusSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        new_status = serializer.validated_data["status"]

        now = timezone.now()

        # Passage vers un statut final → renseigne completed_at (et started_at)
        if new_status.is_final:
            if not task.completed_at:
                task.completed_at = now
            if not task.started_at:
                task.started_at = now
        # Passage vers un statut initial → réinitialise les timestamps
        elif new_status.is_initial:
            task.started_at = None
            task.completed_at = None
        # Passage vers un statut intermédiaire → efface completed_at
        else:
            if task.completed_at:
                task.completed_at = None

        task.status = new_status
        task.save()

        return Response(
            ProductionTaskSerializer(task, context={"request": request}).data
        )