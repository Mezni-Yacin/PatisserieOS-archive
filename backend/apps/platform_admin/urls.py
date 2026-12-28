from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    PlatformAnnouncementViewSet,
    PlatformModulesView,
    PublishedAnnouncementsView,
    PlatformSummaryView,
    PlatformSettingsView,
    SaaSInvoiceViewSet,
    SaaSPaymentViewSet,
)


router = DefaultRouter()
router.register("payments", SaaSPaymentViewSet, basename="platform-payment")
router.register("invoices", SaaSInvoiceViewSet, basename="platform-invoice")
router.register(
    "announcements", PlatformAnnouncementViewSet, basename="platform-announcement"
)

urlpatterns = [
    path(
        "announcements/feed/",
        PublishedAnnouncementsView.as_view(),
        name="published-platform-announcements",
    ),
    path("summary/", PlatformSummaryView.as_view(), name="platform-summary"),
    path("modules/", PlatformModulesView.as_view(), name="platform-modules"),
    path("settings/", PlatformSettingsView.as_view(), name="platform-settings"),
    path("", include(router.urls)),
]
