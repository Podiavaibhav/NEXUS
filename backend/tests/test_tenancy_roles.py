import pytest
from rest_framework.test import APIClient

from apps.audit.models import AuditLog
from apps.catalog.models import Product
from apps.organizations.models import Invitation, Membership, Organization
from tests.utils import (
    PASSWORD,
    add_stock,
    api_client,
    auth_header,
    make_category,
    make_customer,
    make_org,
    make_product,
    make_user,
    make_warehouse,
)

pytestmark = pytest.mark.django_db


def test_create_organization_creates_owner_membership_atomically(owner):
    response = api_client(owner).post(
        "/api/v1/organizations/", {"name": "New Co", "business_type": "retail"}, format="json"
    )
    assert response.status_code == 201
    org = Organization.objects.get(id=response.data["id"])
    membership = Membership.objects.get(organization=org, user=owner)
    assert membership.role == "owner" and membership.status == "active"
    assert response.data["role"] == "owner"
    assert org.slug == "new-co"


def test_list_organizations_only_returns_memberships(owner, org, other_owner, other_org):
    response = api_client(owner).get("/api/v1/organizations/")
    assert response.status_code == 200
    ids = [item["id"] for item in response.data["results"]]
    assert str(org.id) in ids
    assert str(other_org.id) not in ids


def test_foreign_organization_detail_returns_404(owner, org, other_owner, other_org):
    response = api_client(owner).get(f"/api/v1/organizations/{other_org.id}/")
    assert response.status_code == 404


def test_org_header_missing_or_forged_is_rejected(owner, org, other_owner, other_org):
    assert api_client(owner).get("/api/v1/products/").status_code == 403
    client = APIClient()
    token = auth_header(owner)
    client.credentials(HTTP_AUTHORIZATION=token, HTTP_X_ORGANIZATION_ID=str(other_org.id))
    assert client.get("/api/v1/products/").status_code == 403
    client.credentials(HTTP_AUTHORIZATION=token, HTTP_X_ORGANIZATION_ID="not-a-uuid")
    assert client.get("/api/v1/products/").status_code == 403


def test_tenant_cannot_read_update_delete_foreign_records(owner, org, other_owner, other_org):
    product = make_product(other_org, sku="OTHER-1", name="Foreign Product")
    make_product(org, sku="MINE-1", name="My Product")
    client = api_client(owner, org)

    listed = client.get("/api/v1/products/")
    assert listed.status_code == 200
    skus = [item["sku"] for item in listed.data["results"]]
    assert skus == ["MINE-1"]

    assert client.get(f"/api/v1/products/{product.id}/").status_code == 404
    assert (
        client.patch(
            f"/api/v1/products/{product.id}/", {"name": "Hacked"}, format="json"
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/products/{product.id}/").status_code == 404
    product.refresh_from_db()
    assert product.name == "Foreign Product"


def test_client_supplied_organization_is_ignored(owner, org, other_org):
    category = make_category(org)
    response = api_client(owner, org).post(
        "/api/v1/products/",
        {
            "name": "Scoped Product",
            "sku": "SCOPE-1",
            "category": str(category.id),
            "cost_price": "10.00",
            "selling_price": "20.00",
            "organization": str(other_org.id),
        },
        format="json",
    )
    assert response.status_code == 201
    product = Product.objects.get(id=response.data["id"])
    assert product.organization_id == org.id


def test_product_cannot_use_foreign_category(owner, org, other_owner, other_org):
    foreign_category = make_category(other_org, "Foreign")
    response = api_client(owner, org).post(
        "/api/v1/products/",
        {
            "name": "Bad Product",
            "sku": "BAD-1",
            "category": str(foreign_category.id),
            "cost_price": "10.00",
            "selling_price": "20.00",
        },
        format="json",
    )
    assert response.status_code == 400
    assert "category" in response.data["errors"]


def test_order_rejects_foreign_customer_warehouse_and_product(owner, org, other_org, staff):
    warehouse = make_warehouse(org)
    customer = make_customer(org)
    product = make_product(org)
    add_stock(org, warehouse, product, 10)
    foreign_warehouse = make_warehouse(other_org, name="Foreign WH", code="FOR-1")
    foreign_customer = make_customer(other_org, "Foreign Customer", "f@example.com")
    foreign_product = make_product(other_org, sku="FOR-1", name="Foreign Product")
    client = api_client(staff, org)

    assert (
        client.post(
            "/api/v1/orders/",
            {
                "customer": str(foreign_customer.id),
                "warehouse": str(warehouse.id),
                "items": [{"product": str(product.id), "quantity": 1}],
            },
            format="json",
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/api/v1/orders/",
            {
                "customer": str(customer.id),
                "warehouse": str(foreign_warehouse.id),
                "items": [{"product": str(product.id), "quantity": 1}],
            },
            format="json",
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/api/v1/orders/",
            {
                "customer": str(customer.id),
                "warehouse": str(warehouse.id),
                "items": [{"product": str(foreign_product.id), "quantity": 1}],
            },
            format="json",
        ).status_code
        == 404
    )


def test_staff_role_restrictions(owner, org, staff, manager):
    category = make_category(org)
    product = make_product(org)
    warehouse = make_warehouse(org)
    add_stock(org, warehouse, product, 10)
    client = api_client(staff, org)

    # Staff can read the catalogue and inventory.
    assert client.get("/api/v1/products/").status_code == 200
    assert client.get("/api/v1/inventory/").status_code == 200

    # Staff cannot change master data or inventory.
    assert (
        client.post(
            "/api/v1/products/",
            {
                "name": "Nope",
                "sku": "NOPE-1",
                "category": str(category.id),
                "cost_price": "1.00",
                "selling_price": "2.00",
            },
            format="json",
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/v1/warehouses/", {"name": "WH", "code": "WH-9"}, format="json"
        ).status_code
        == 403
    )
    assert (
        client.post("/api/v1/customers/", {"name": "Customer X"}, format="json").status_code == 403
    )
    assert (
        client.post("/api/v1/suppliers/", {"name": "Supplier X"}, format="json").status_code == 403
    )
    assert (
        client.post(
            "/api/v1/inventory/adjustments/",
            {
                "warehouse": str(warehouse.id),
                "product": str(product.id),
                "movement_type": "ADJUSTMENT_IN",
                "quantity": 1,
                "reason": "Testing",
            },
            format="json",
        ).status_code
        == 403
    )
    assert client.get("/api/v1/analytics/overview/").status_code == 403
    assert client.get("/api/v1/audit-logs/").status_code == 403
    assert client.get(f"/api/v1/organizations/{org.id}/members/").status_code == 403

    # Staff can create and process orders (checked in the orders tests too).
    customer = make_customer(org)
    created = client.post(
        "/api/v1/orders/",
        {
            "customer": str(customer.id),
            "warehouse": str(warehouse.id),
            "items": [{"product": str(product.id), "quantity": 1}],
        },
        format="json",
    )
    assert created.status_code == 201

    # Manager has management access.
    manager_client = api_client(manager, org)
    assert (
        manager_client.post(
            "/api/v1/products/",
            {
                "name": "Manager Product",
                "sku": "MGR-1",
                "category": str(category.id),
                "cost_price": "5.00",
                "selling_price": "9.00",
            },
            format="json",
        ).status_code
        == 201
    )
    assert manager_client.get("/api/v1/analytics/overview/").status_code == 200


def test_invitation_flow_and_role_limits(owner, org, admin):
    owner_client = api_client(owner, org)
    admin_client = api_client(admin, org)

    # Admin cannot invite owner/admin; can invite manager.
    assert (
        admin_client.post(
            f"/api/v1/organizations/{org.id}/invitations/",
            {"email": "new-owner@example.com", "role": "owner"},
            format="json",
        ).status_code
        == 403
    )
    invited = admin_client.post(
        f"/api/v1/organizations/{org.id}/invitations/",
        {"email": "new-manager@example.com", "role": "manager"},
        format="json",
    )
    assert invited.status_code == 201
    invite_url = invited.data["invite_url"]
    token = invite_url.rsplit("/", 1)[-1]
    invitation = Invitation.objects.get(id=invited.data["id"])
    assert invitation.token_hash != token
    assert len(invitation.token_hash) == 64

    # Accept publicly with a new account.
    accept = APIClient().post(
        "/api/v1/invitations/accept/",
        {
            "token": token,
            "display_name": "New Manager",
            "password": "AnotherPass123",
        },
        format="json",
    )
    assert accept.status_code == 200
    membership = Membership.objects.get(organization=org, user__email="new-manager@example.com")
    assert membership.role == "manager"

    # Single use.
    reuse = APIClient().post(
        "/api/v1/invitations/accept/",
        {
            "token": token,
            "display_name": "Again",
            "password": "AnotherPass123",
        },
        format="json",
    )
    assert reuse.status_code == 400

    # Owner can invite an admin.
    assert (
        owner_client.post(
            f"/api/v1/organizations/{org.id}/invitations/",
            {"email": "new-admin@example.com", "role": "admin"},
            format="json",
        ).status_code
        == 201
    )


def test_invitation_rejects_wrong_email_account(owner, org, manager):
    owner_client = api_client(owner, org)
    invited = owner_client.post(
        f"/api/v1/organizations/{org.id}/invitations/",
        {"email": "invitee@example.com", "role": "staff"},
        format="json",
    )
    token = invited.data["invite_url"].rsplit("/", 1)[-1]
    # Manager signs in, but the invitation is for another email address.
    response = api_client(manager).post(
        "/api/v1/invitations/accept/", {"token": token}, format="json"
    )
    assert response.status_code == 403


def test_member_role_rules(owner, org, admin, staff):
    staff_membership = Membership.objects.get(organization=org, user=staff)
    owner_membership = Membership.objects.get(organization=org, user=owner)
    admin_client = api_client(admin, org)
    owner_client = api_client(owner, org)

    # Admin cannot change the owner or another admin.
    assert (
        admin_client.patch(
            f"/api/v1/organizations/{org.id}/members/{owner_membership.id}/",
            {"role": "staff"},
            format="json",
        ).status_code
        == 403
    )

    # Owner can promote staff to manager.
    promoted = owner_client.patch(
        f"/api/v1/organizations/{org.id}/members/{staff_membership.id}/",
        {"role": "manager"},
        format="json",
    )
    assert promoted.status_code == 200
    assert promoted.data["role"] == "manager"

    # Nobody can change their own role.
    assert (
        owner_client.patch(
            f"/api/v1/organizations/{org.id}/members/{owner_membership.id}/",
            {"role": "admin"},
            format="json",
        ).status_code
        == 400
    )

    # Admin cannot remove owner; owner can remove a member.
    assert (
        admin_client.delete(
            f"/api/v1/organizations/{org.id}/members/{owner_membership.id}/"
        ).status_code
        == 403
    )
    assert (
        owner_client.delete(
            f"/api/v1/organizations/{org.id}/members/{staff_membership.id}/"
        ).status_code
        == 204
    )


def test_transfer_ownership(owner, org, admin):
    admin_membership = Membership.objects.get(organization=org, user=admin)
    response = api_client(owner, org).post(
        f"/api/v1/organizations/{org.id}/transfer-ownership/",
        {"membership_id": str(admin_membership.id)},
        format="json",
    )
    assert response.status_code == 200
    admin_membership.refresh_from_db()
    assert admin_membership.role == "owner"
    assert Membership.objects.get(organization=org, user=owner).role == "admin"


def test_audit_log_access(owner, org, manager, staff):
    product = make_product(org)
    warehouse = make_warehouse(org)
    add_stock(org, warehouse, product, 3)
    owner_client = api_client(owner, org)
    response = owner_client.get("/api/v1/audit-logs/")
    assert response.status_code == 200
    assert AuditLog.objects.filter(organization=org).exists()
    assert api_client(manager, org).get("/api/v1/audit-logs/").status_code == 403
    assert api_client(staff, org).get("/api/v1/audit-logs/").status_code == 403


def test_onboarding_checklist(owner, org, manager):
    client = api_client(owner, org)
    empty = client.get(f"/api/v1/organizations/{org.id}/onboarding/")
    assert empty.status_code == 200
    assert empty.data["completed"] == 0

    category = make_category(org)
    product = make_product(org, category=category)
    warehouse = make_warehouse(org)
    add_stock(org, warehouse, product, 5)
    customer = make_customer(org)
    assert (
        api_client(manager, org)
        .post(
            "/api/v1/orders/",
            {
                "customer": str(customer.id),
                "warehouse": str(warehouse.id),
                "items": [{"product": str(product.id), "quantity": 1}],
            },
            format="json",
        )
        .status_code
        == 201
    )

    done = client.get(f"/api/v1/organizations/{org.id}/onboarding/")
    assert done.data["completed"] == 5
    assert all(
        done.data[key]
        for key in (
            "has_product",
            "has_warehouse",
            "has_opening_inventory",
            "has_customer",
            "has_order",
        )
    )


def test_health_endpoints_are_public():
    assert APIClient().get("/health/live/").status_code == 200
    ready = APIClient().get("/health/ready/")
    assert ready.status_code == 200
    assert ready.data["database"] == "up"


def test_new_user_cannot_use_foreign_org_header(owner):
    other = make_org(
        make_user("stranger@example.com", "Stranger"), "Stranger Co", slug="stranger-co"
    )
    response = api_client(owner, other).get("/api/v1/products/")
    assert response.status_code == 403
    assert "Stranger" not in str(response.data)
