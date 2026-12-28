"""Autorise le gestionnaire de stock à consulter les succursales du tenant."""

from django.db import migrations


def add_branch_read_permission(apps, schema_editor):
    Permission = apps.get_model("permissions", "Permission")
    Role = apps.get_model("permissions", "Role")
    role = Role.objects.filter(
        tenant__isnull=True,
        is_system=True,
        code="INVENTORY_MANAGER",
    ).first()
    permission = Permission.objects.filter(code="branches.view").first()
    if role and permission:
        role.permissions.add(permission)


def remove_branch_read_permission(apps, schema_editor):
    Permission = apps.get_model("permissions", "Permission")
    Role = apps.get_model("permissions", "Role")
    role = Role.objects.filter(
        tenant__isnull=True,
        is_system=True,
        code="INVENTORY_MANAGER",
    ).first()
    permission = Permission.objects.filter(code="branches.view").first()
    if role and permission:
        role.permissions.remove(permission)


class Migration(migrations.Migration):
    dependencies = [
        ("permissions", "0019_customer_storefront_access"),
    ]

    operations = [
        migrations.RunPython(
            add_branch_read_permission,
            reverse_code=remove_branch_read_permission,
        ),
    ]
