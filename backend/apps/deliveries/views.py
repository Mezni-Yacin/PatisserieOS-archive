"""ViewSets DeliveryAddress et Delivery."""

from django.db.models import Exists, OuterRef
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.api.permissions import HasRBACPermission, HasTenantAccess
from apps.permissions.models import UserRole
from apps.permissions.services import get_role_branch_ids, has_role

from .models import Delivery, DeliveryAddress
from .serializers import (
    AssignSerializer,
    DeliverSerializer,
    DeliveryAddressListSerializer,
    DeliveryAddressSerializer,
    DeliveryListSerializer,
    DeliverySerializer,
    FailSerializer,
)


# ---------------------------------------------------------------------------
# DeliveryAddress
# ---------------------------------------------------------------------------
class DeliveryAddressViewSet(viewsets.ModelViewSet):
    """
    /api/v1/ops/delivery-addresses/

    CRUD sur les adresses de livraison (tenant-scoped).
    """

    permission_classes = [IsAuthenticated, HasTenantAccess, HasRBACPermission]
    search_fields = ("recipient_name", "recipient_phone", "city", "address_line")
    filterset_fields = ("customer", "governorate", "is_default")
    ordering_fields = ("created_at", "is_default")
    ordering = ("-is_default", "-created_at")

    @property
    def required_permission(self):
        mapping = {
            "list": "deliveries.view",
            "retrieve": "deliveries.view",
            "create": "deliveries.assign",
            "update": "deliveries.assign",
            "partial_update": "deliveries.assign",
            "destroy": "deliveries.assign",
        }
        return mapping.get(self.action, "deliveries.view")

    def get_serializer_class(self):
        if self.action == "list":
            return DeliveryAddressListSerializer
        return DeliveryAddressSerializer

    def get_queryset(self):
        queryset = DeliveryAddress.objects.select_related("customer").all()
        tenant = getattr(self.request, "tenant", None)
        if tenant and has_role(
            self.request.user, "STORE_MANAGER", tenant.id
        ):
            branch_ids = get_role_branch_ids(
                self.request.user, "STORE_MANAGER", tenant.id
            )
            linked_deliveries = Delivery.objects.filter(
                delivery_address_id=OuterRef("pk")
            )
            queryset = queryset.annotate(
                has_accessible_delivery=Exists(
                    linked_deliveries.filter(branch_id__in=branch_ids)
                ),
                has_other_branch_delivery=Exists(
                    linked_deliveries.exclude(branch_id__in=branch_ids)
                ),
            ).filter(
                has_accessible_delivery=True,
                has_other_branch_delivery=False,
            )
        if tenant and has_role(
            self.request.user, "DELIVERY_PERSONNEL", tenant.id
        ):
            queryset = queryset.filter(
                deliveries__driver=self.request.user
            ).distinct()
        return queryset

    def perform_create(self, serializer):
        tenant = getattr(self.request, "tenant", None)
        if tenant and has_role(
            self.request.user, "STORE_MANAGER", tenant.id
        ):
                raise PermissionDenied(
                    "Une adresse doit être associée à une livraison avant sa gestion."
                )
        serializer.save()

    def perform_update(self, serializer):
        tenant = getattr(self.request, "tenant", None)
        if tenant and has_role(
            self.request.user, "STORE_MANAGER", tenant.id
        ):
            allowed_branch_ids = get_role_branch_ids(
                self.request.user, "STORE_MANAGER", tenant.id
            )
            if serializer.instance.deliveries.exclude(
                branch_id__in=allowed_branch_ids
            ).exists():
                raise PermissionDenied(
                    "Cette adresse est également utilisée par une autre succursale."
                )
        serializer.save()

    def perform_destroy(self, instance):
        tenant = getattr(self.request, "tenant", None)
        if tenant and has_role(
            self.request.user, "STORE_MANAGER", tenant.id
        ):
            allowed_branch_ids = get_role_branch_ids(
                self.request.user, "STORE_MANAGER", tenant.id
            )
            if instance.deliveries.exclude(
                branch_id__in=allowed_branch_ids
            ).exists():
                raise PermissionDenied(
                    "Cette adresse est également utilisée par une autre succursale."
                )
        instance.delete()


# ---------------------------------------------------------------------------
# Delivery
# ---------------------------------------------------------------------------
class DeliveryViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """
    /api/v1/ops/deliveries/

    - `list`/`retrieve` : livraisons du tenant
    - `create` : créer pour une commande `delivery`
    - `update` : modifier zone/address/driver (avant assignation)
    - `assign` : PENDING → ASSIGNED (driver requis)
    - `pick_up` : ASSIGNED → PICKED_UP
    - `start` : PICKED_UP → IN_TRANSIT
    - `deliver` : IN_TRANSIT → DELIVERED (COD + preuve)
    - `fail` : → FAILED (raison requise)
    """

    permission_classes = [IsAuthenticated, HasTenantAccess, HasRBACPermission]
    search_fields = ("order__order_number", "driver__email")
    filterset_fields = ("status", "driver", "branch", "delivery_zone")
    ordering_fields = ("created_at", "assigned_at", "delivered_at")
    ordering = ("-created_at",)

    @property
    def required_permission(self):
        mapping = {
            "list": "deliveries.view",
            "retrieve": "deliveries.view",
            "create": "deliveries.assign",
            "update": "deliveries.assign",
            "partial_update": "deliveries.assign",
            "assign": "deliveries.assign",
            "eligible_drivers": "deliveries.assign",
            "pick_up": "deliveries.update_status",
            "start": "deliveries.update_status",
            "deliver": "deliveries.update_status",
            "fail": "deliveries.update_status",
        }
        return mapping.get(self.action, "deliveries.view")

    def get_serializer_class(self):
        if self.action == "list":
            return DeliveryListSerializer
        if self.action == "assign":
            return AssignSerializer
        if self.action == "deliver":
            return DeliverSerializer
        if self.action == "fail":
            return FailSerializer
        return DeliverySerializer

    def get_queryset(self):
        queryset = Delivery.objects.select_related(
            "order", "branch", "driver", "delivery_zone", "delivery_address"
        ).all()
        tenant = getattr(self.request, "tenant", None)
        if tenant and has_role(
            self.request.user, "DELIVERY_PERSONNEL", tenant.id
        ):
            queryset = queryset.filter(driver=self.request.user)
        if tenant and has_role(
            self.request.user, "STORE_MANAGER", tenant.id
        ):
            queryset = queryset.filter(
                branch_id__in=get_role_branch_ids(
                    self.request.user, "STORE_MANAGER", tenant.id
                )
            )
        return queryset

    @action(detail=False, methods=["get"], url_path="eligible-drivers")
    def eligible_drivers(self, request):
        tenant = getattr(request, "tenant", None)
        branch_id = request.query_params.get("branch")
        if tenant and has_role(request.user, "STORE_MANAGER", tenant.id):
            allowed_branch_ids = get_role_branch_ids(
                request.user, "STORE_MANAGER", tenant.id
            )
            if not branch_id or not allowed_branch_ids.filter(
                branch_id=branch_id
            ).exists():
                return Response(
                    {"branch": "Succursale non autorisée."},
                    status=status.HTTP_404_NOT_FOUND,
                )
        else:
            return Response(
                {"detail": "Cette liste est réservée aux gérants de succursale."},
                status=status.HTTP_403_FORBIDDEN,
            )

        drivers = UserRole.objects.filter(
            role__code="DELIVERY_PERSONNEL",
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
            for assignment in drivers
        ])

    # ------------------------------------------------------------------ #
    #  Actions
    # ------------------------------------------------------------------ #
    @action(detail=True, methods=["post"])
    def assign(self, request, pk=None):
        """POST /api/v1/ops/deliveries/{id}/assign/ — Body: {"driver": "<uuid>"}"""
        delivery = self.get_object()
        serializer = AssignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        tenant = getattr(request, "tenant", None)
        driver = serializer.validated_data["driver"]
        if tenant and has_role(request.user, "STORE_MANAGER", tenant.id):
            if not UserRole.objects.filter(
                user=driver,
                role__code="DELIVERY_PERSONNEL",
                tenant_id=tenant.id,
                branch_id=delivery.branch_id,
                is_active=True,
            ).exists():
                return Response(
                    {"driver": "Le livreur doit être affecté à cette succursale."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        try:
            delivery.transition_to(
                "assigned", driver=driver
            )
        except Exception as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(
            DeliverySerializer(delivery, context={"request": request}).data
        )

    @action(detail=True, methods=["post"], url_path="pick-up")
    def pick_up(self, request, pk=None):
        """POST /api/v1/ops/deliveries/{id}/pick-up/"""
        delivery = self.get_object()
        try:
            delivery.transition_to("picked_up")
        except Exception as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(
            DeliverySerializer(delivery, context={"request": request}).data
        )

    @action(detail=True, methods=["post"])
    def start(self, request, pk=None):
        """POST /api/v1/ops/deliveries/{id}/start/"""
        delivery = self.get_object()
        try:
            delivery.transition_to("in_transit")
        except Exception as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(
            DeliverySerializer(delivery, context={"request": request}).data
        )

    @action(detail=True, methods=["post"])
    def deliver(self, request, pk=None):
        """
        POST /api/v1/ops/deliveries/{id}/deliver/

        Body optionnel : {"cod_amount_collected": "50.000", "proof_photo": <file>}
        """
        delivery = self.get_object()
        serializer = DeliverSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # Applique les champs avant la transition (pour passer clean())
        if serializer.validated_data.get("cod_amount_collected") is not None:
            delivery.cod_amount_collected = serializer.validated_data[
                "cod_amount_collected"
            ]
        if serializer.validated_data.get("proof_photo"):
            delivery.proof_photo = serializer.validated_data["proof_photo"]

        try:
            delivery.transition_to("delivered")
        except Exception as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(
            DeliverySerializer(delivery, context={"request": request}).data
        )

    @action(detail=True, methods=["post"])
    def fail(self, request, pk=None):
        """POST /api/v1/ops/deliveries/{id}/fail/ — Body: {"failure_reason": "..."}"""
        delivery = self.get_object()
        serializer = FailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            delivery.transition_to(
                "failed",
                failure_reason=serializer.validated_data["failure_reason"],
            )
        except Exception as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(
            DeliverySerializer(delivery, context={"request": request}).data
        )