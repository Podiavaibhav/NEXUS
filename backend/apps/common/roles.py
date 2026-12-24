OWNER = "owner"
ADMIN = "admin"
MANAGER = "manager"
STAFF = "staff"

ROLE_CHOICES = [
    (OWNER, "Owner"),
    (ADMIN, "Admin"),
    (MANAGER, "Manager"),
    (STAFF, "Staff"),
]

ALL_ROLES = frozenset({OWNER, ADMIN, MANAGER, STAFF})
ADMIN_ROLES = frozenset({OWNER, ADMIN})
MANAGEMENT_ROLES = frozenset({OWNER, ADMIN, MANAGER})
OWNER_ONLY = frozenset({OWNER})
