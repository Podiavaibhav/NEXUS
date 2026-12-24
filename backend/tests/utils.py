from decimal import Decimal

from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import User
from apps.catalog.models import Category, Product
from apps.customers.models import Customer
from apps.inventory.services import adjust_stock
from apps.organizations.models import Membership, Organization
from apps.suppliers.models import Supplier
from apps.warehouses.models import Warehouse

PASSWORD = "TestPass123!"


def make_user(email="owner@example.com", display_name="Test User", password=PASSWORD):
    return User.objects.create_user(email=email, password=password, display_name=display_name)


def make_org(owner, name="Acme Retail", slug=None, **kwargs):
    org = Organization.objects.create(
        name=name, slug=slug or name.lower().replace(" ", "-"), **kwargs
    )
    Membership.objects.create(organization=org, user=owner, role="owner", status="active")
    return org


def add_member(org, email, role="manager", display_name=None):
    user = make_user(email=email, display_name=display_name or email.split("@")[0].title())
    Membership.objects.create(organization=org, user=user, role=role, status="active")
    return user


def api_client(user, org=None):
    client = APIClient()
    token = str(RefreshToken.for_user(user).access_token)
    headers = {"HTTP_AUTHORIZATION": f"Bearer {token}"}
    if org is not None:
        headers["HTTP_X_ORGANIZATION_ID"] = str(org.id)
    client.credentials(**headers)
    return client


def make_category(org, name="General"):
    base = name.lower().replace(" ", "-").replace("&", "and")
    slug = base
    suffix = 2
    while Category.objects.filter(organization=org, slug=slug).exists():
        slug = f"{base}-{suffix}"
        suffix += 1
    return Category.objects.create(organization=org, name=name, slug=slug)


def auth_header(user):
    return f"Bearer {RefreshToken.for_user(user).access_token}"


def make_product(
    org,
    category=None,
    name="Widget",
    sku="SKU-1",
    cost_price="60.00",
    selling_price="100.00",
    reorder_level=5,
    is_active=True,
):
    category = category or make_category(org)
    return Product.objects.create(
        organization=org,
        category=category,
        name=name,
        sku=sku,
        cost_price=Decimal(cost_price),
        selling_price=Decimal(selling_price),
        reorder_level=reorder_level,
        is_active=is_active,
    )


def make_warehouse(org, name="Main Warehouse", code="MAIN", is_active=True):
    return Warehouse.objects.create(
        organization=org, name=name, code=code, city="Mumbai", is_active=is_active
    )


def make_customer(org, name="Customer One", email="customer@example.com"):
    return Customer.objects.create(organization=org, name=name, email=email)


def make_supplier(org, name="Supplier One", email="supplier@example.com"):
    return Supplier.objects.create(organization=org, name=name, email=email)


def add_stock(org, warehouse, product, quantity, actor=None):
    movement, balance = adjust_stock(
        organization=org,
        warehouse=warehouse,
        product=product,
        movement_type="OPENING",
        quantity=quantity,
        reason="Opening stock for test",
        actor=actor,
    )
    return movement, balance
