"""Donne au rôle CUSTOMER l'accès lecture aux succursales et la création d'avis."""

from django.db import migrations


def add_customer_permissions(apps, schema_editor):
    Permission = apps.get_model("permissions", "Permission")
    Role = apps.get_model("permissions", "Role")
    role = Role.objects.filter(
        tenant__isnull=True,
        is_system=True,
        code="CUSTOMER",
    ).first()
    if role is None:
        return

    branch_permission = Permission.objects.filter(code="branches.view").first()
    if branch_permission is not None:
        role.permissions.add(branch_permission)

    review_permission, _ = Permission.objects.get_or_create(
        code="reviews.create",
        defaults={
            "module": "reviews",
            "name": {"fr": "Créer un avis client", "en": "Create customer review"},
            "description": {},
        },
    )
    role.permissions.add(review_permission)


def remove_customer_permissions(apps, schema_editor):
    Role = apps.get_model("permissions", "Role")
    Permission = apps.get_model("permissions", "Permission")
    role = Role.objects.filter(
        tenant__isnull=True,
        is_system=True,
        code="CUSTOMER",
    ).first()
    if role is None:
        return

    for code in ("branches.view", "reviews.create"):
        permission = Permission.objects.filter(code=code).first()
        if permission is not None:
            role.permissions.remove(permission)


class Migration(migrations.Migration):
    dependencies = [
        ("permissions", "0018_add_audit_permissions"),
    ]

    operations = [
        migrations.RunPython(
            add_customer_permissions,
            reverse_code=remove_customer_permissions,
        ),
    ]
