"""ViewSets Employee."""

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.api.permissions import HasRBACPermission, HasTenantAccess
from apps.permissions.services import get_role_branch_ids, has_role

from .models import Employee
from .serializers import (
    EmployeeListSerializer,
    EmployeeSerializer,
    SetPinSerializer,
    VerifyPinSerializer,
)


class EmployeeViewSet(viewsets.ModelViewSet):
    """
    /api/v1/crm/employees/

    - CRUD complet scopé tenant
    - `set-pin` : définir le PIN POS (haché)
    - `verify-pin` : vérifier un PIN (POS en ligne)
    """

    permission_classes = [IsAuthenticated, HasTenantAccess, HasRBACPermission]
    search_fields = (
        "employee_code",
        "user__email",
        "user__first_name",
        "user__last_name",
        "job_title",
    )
    filterset_fields = ("status", "branch")
    ordering_fields = ("employee_code", "created_at")
    ordering = ("employee_code",)

    @property
    def required_permission(self):
        mapping = {
            "list": "employees.view",
            "retrieve": "employees.view",
            "create": "employees.create",
            "update": "employees.update",
            "partial_update": "employees.update",
            "destroy": "employees.delete",
            "set_pin": "employees.update",
            "verify_pin": "employees.view",
        }
        return mapping.get(self.action, "employees.view")

    def get_serializer_class(self):
        if self.action == "list":
            return EmployeeListSerializer
        if self.action == "set_pin":
            return SetPinSerializer
        if self.action == "verify_pin":
            return VerifyPinSerializer
        return EmployeeSerializer

    def get_queryset(self):
        queryset = Employee.objects.select_related("user", "branch").all()
        tenant = getattr(self.request, "tenant", None)
        if tenant and has_role(
            self.request.user, "STORE_MANAGER", tenant.id
        ):
            queryset = queryset.filter(
                branch_id__in=get_role_branch_ids(
                    self.request.user, "STORE_MANAGER", tenant.id
                )
            )
        return queryset

    def perform_create(self, serializer):
        tenant = getattr(self.request, "tenant", None)
        if tenant and has_role(
            self.request.user, "STORE_MANAGER", tenant.id
        ):
            branch = serializer.validated_data.get("branch")
            allowed_branch_ids = get_role_branch_ids(
                self.request.user, "STORE_MANAGER", tenant.id
            )
            if branch is None or branch.id not in allowed_branch_ids:
                raise ValidationError(
                    {"branch": "L’employé doit être lié à l’une de vos succursales."}
                )
        serializer.save()

    def perform_update(self, serializer):
        tenant = getattr(self.request, "tenant", None)
        if tenant and has_role(
            self.request.user, "STORE_MANAGER", tenant.id
        ):
            branch = serializer.validated_data.get(
                "branch", serializer.instance.branch
            )
            allowed_branch_ids = get_role_branch_ids(
                self.request.user, "STORE_MANAGER", tenant.id
            )
            if branch.id not in allowed_branch_ids:
                raise ValidationError(
                    {"branch": "L’employé doit rester dans l’une de vos succursales."}
                )
        serializer.save()

    # ------------------------------------------------------------------ #
    #  Actions
    # ------------------------------------------------------------------ #
    @action(detail=True, methods=["post"], url_path="set-pin")
    def set_pin(self, request, pk=None):
        """POST /api/v1/crm/employees/{id}/set-pin/ — Body: {"pin": "1234"}"""
        employee = self.get_object()
        serializer = SetPinSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        if employee.status == Employee.Status.TERMINATED:
            return Response(
                {"error": "Impossible de définir un PIN pour un employé en fin de contrat."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        employee.set_pos_pin(serializer.validated_data["pin"])
        employee.save(update_fields=["pos_pin_hash", "updated_at"])
        return Response({"status": "ok", "message": "PIN POS mis à jour."})

    @action(detail=True, methods=["post"], url_path="verify-pin")
    def verify_pin(self, request, pk=None):
        """POST /api/v1/crm/employees/{id}/verify-pin/ — Body: {"pin": "1234"}"""
        employee = self.get_object()
        serializer = VerifyPinSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        if not employee.check_pos_pin(serializer.validated_data["pin"]):
            return Response(
                {"valid": False, "error": "PIN incorrect."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response({"valid": True})