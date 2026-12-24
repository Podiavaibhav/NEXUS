from .models import AuditLog


def log_action(
    *,
    organization,
    actor,
    action: str,
    resource_type: str,
    resource_id=None,
    metadata: dict | None = None,
    ip_address: str | None = None,
):
    """Write an audit record. Never pass secrets (passwords, tokens, card data)."""
    return AuditLog.objects.create(
        organization=organization,
        actor=actor if getattr(actor, "is_authenticated", False) or actor is None else None,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        metadata=metadata or {},
        ip_address=ip_address,
    )
