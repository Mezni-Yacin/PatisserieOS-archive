def record_platform_action(
    request,
    *,
    action,
    entity_type,
    entity_id,
    tenant=None,
    changes=None,
    severity="info",
):
    from apps.audit_logs.models import AuditLog

    actor = request.user if request.user.is_authenticated else None
    return AuditLog.objects.create(
        tenant=tenant,
        actor=actor,
        actor_label=actor.email if actor else "Système",
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        changes=changes or {},
        severity=severity,
        ip_address=request.META.get("REMOTE_ADDR"),
        user_agent=request.META.get("HTTP_USER_AGENT", "")[:300],
        request_id=getattr(request, "request_id", ""),
    )
