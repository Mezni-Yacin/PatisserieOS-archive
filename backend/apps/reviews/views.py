"""ViewSets Review."""

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.api.permissions import HasRBACPermission, HasTenantAccess
from apps.customers.models import Customer
from apps.permissions.services import has_role

from .models import Review
from .serializers import (
    ReplyReviewSerializer,
    ReviewListSerializer,
    ReviewSerializer,
)


class ReviewViewSet(viewsets.ModelViewSet):
    """
    /api/v1/support/reviews/

    CRUD sur les avis clients + actions de modération.

    Permissions :
      - `reviews.view`   : list / retrieve
      - `reviews.create` : create client review
      - `reviews.manage` : update / delete / reply / approve / reject
    """

    permission_classes = [IsAuthenticated, HasTenantAccess, HasRBACPermission]
    filterset_fields = (
        "is_approved", "is_verified_purchase", "rating",
        "product", "order", "customer",
    )
    ordering_fields = ("created_at", "rating")
    ordering = ("-created_at",)

    @property
    def required_permission(self):
        tenant = getattr(self.request, "tenant", None)
        if (
            self.action == "create"
            and tenant
            and has_role(self.request.user, "CUSTOMER", tenant.id)
        ):
            return "reviews.create"

        mapping = {
            "list": "reviews.view",
            "retrieve": "reviews.view",
            "create": "reviews.manage",
            "update": "reviews.manage",
            "partial_update": "reviews.manage",
            "destroy": "reviews.manage",
            "reply": "reviews.manage",
            "approve": "reviews.manage",
            "reject": "reviews.manage",
        }
        return mapping.get(self.action, "reviews.view")

    def get_serializer_class(self):
        if self.action == "list":
            return ReviewListSerializer
        if self.action == "reply":
            return ReplyReviewSerializer
        return ReviewSerializer

    def get_serializer(self, *args, **kwargs):
        tenant = getattr(self.request, "tenant", None)
        if (
            self.action == "create"
            and tenant
            and has_role(self.request.user, "CUSTOMER", tenant.id)
            and kwargs.get("data") is not None
        ):
            customer = Customer.objects.filter(
                tenant_id=tenant.id,
                user=self.request.user,
            ).first()
            if customer is None:
                raise ValidationError(
                    {"customer": "Aucun profil client n’est lié à ce compte."}
                )
            data = kwargs["data"].copy()
            data["customer"] = str(customer.pk)
            kwargs["data"] = data

        serializer = super().get_serializer(*args, **kwargs)
        return serializer

    def get_queryset(self):
        queryset = Review.objects.select_related(
            "customer", "product", "order"
        ).all()
        tenant = getattr(self.request, "tenant", None)
        if tenant and has_role(self.request.user, "CUSTOMER", tenant.id):
            queryset = queryset.filter(customer__user=self.request.user)
        return queryset

    def perform_create(self, serializer):
        tenant = getattr(self.request, "tenant", None)
        if tenant and has_role(self.request.user, "CUSTOMER", tenant.id):
            customer = Customer.objects.filter(
                tenant_id=tenant.id,
                user=self.request.user,
            ).first()
            if customer is None:
                raise ValidationError(
                    {"customer": "Aucun profil client n’est lié à ce compte."}
                )
            order = serializer.validated_data.get("order")
            if order and order.customer_id != customer.id:
                raise ValidationError(
                    {"order": "Cette commande n’appartient pas à votre compte."}
                )
            serializer.save(
                customer=customer,
                is_approved=False,
                is_verified_purchase=False,
                reply="",
                replied_at=None,
            )
            return
        if "customer" not in serializer.validated_data:
            raise ValidationError(
                {"customer": "Ce champ est obligatoire."}
            )
        serializer.save()

    # ------------------------------------------------------------------ #
    # Action : répondre à un avis
    # ------------------------------------------------------------------ #
    @action(detail=True, methods=["post"])
    def reply(self, request, pk=None):
        """
        POST /api/v1/support/reviews/{id}/reply/

        Body : {"reply": "<message>"}

        Délègue à `Review.reply_to()` qui fixe `reply` + `replied_at`
        atomiquement et passe `full_clean()` (cohérence reply ↔ replied_at).
        """
        review = self.get_object()
        serializer = ReplyReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            review.reply_to(serializer.validated_data["reply"])
        except DjangoValidationError as e:
            return Response(
                {"detail": e.messages if hasattr(e, "messages") else str(e)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        review.refresh_from_db()
        return Response(
            ReviewSerializer(review, context={"request": request}).data
        )

    # ------------------------------------------------------------------ #
    # Action : approuver
    # ------------------------------------------------------------------ #
    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        """POST /api/v1/support/reviews/{id}/approve/"""
        review = self.get_object()
        review.is_approved = True
        review.save()
        return Response(
            ReviewSerializer(review, context={"request": request}).data
        )

    # ------------------------------------------------------------------ #
    # Action : rejeter (masquer)
    # ------------------------------------------------------------------ #
    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        """POST /api/v1/support/reviews/{id}/reject/"""
        review = self.get_object()
        review.is_approved = False
        review.save()
        return Response(
            ReviewSerializer(review, context={"request": request}).data
        )