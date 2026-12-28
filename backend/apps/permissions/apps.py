from django.apps import AppConfig


class PermissionsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.permissions"

    def ready(self):
        # Les signaux sont définis dans models.py, donc déjà importés
        # quand ready() est appelé. Rien à faire ici.
        pass