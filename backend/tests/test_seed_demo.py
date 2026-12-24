import pytest
from django.core.management import call_command

from apps.catalog.models import Product
from apps.customers.models import Customer
from apps.inventory.models import InventoryMovement
from apps.orders.models import Order
from apps.organizations.models import Organization
from apps.procurement.models import PurchaseOrder
from apps.suppliers.models import Supplier
from apps.warehouses.models import Warehouse

pytestmark = pytest.mark.django_db


def test_seed_demo_creates_full_dataset_and_is_safe_to_rerun():
    call_command("seed_demo", verbosity=0)
    org = Organization.objects.get(slug="nexus-demo")
    assert Organization.objects.count() == 2  # demo tenant + isolation tenant
    assert Warehouse.objects.filter(organization=org).count() == 3
    assert Product.objects.filter(organization=org).count() == 20
    assert Customer.objects.filter(organization=org).count() == 10
    assert Supplier.objects.filter(organization=org).count() == 5
    assert InventoryMovement.objects.filter(organization=org).exists()
    assert Order.objects.filter(organization=org).count() >= 10
    assert set(Order.objects.filter(organization=org).values_list("status", flat=True)) >= {
        "PENDING_PAYMENT",
        "PAYMENT_FAILED",
        "CONFIRMED",
        "PROCESSING",
        "SHIPPED",
        "DELIVERED",
        "CANCELLED",
    }
    assert set(PurchaseOrder.objects.filter(organization=org).values_list("status", flat=True)) == {
        "DRAFT",
        "ORDERED",
        "PARTIALLY_RECEIVED",
        "RECEIVED",
    }

    counts = (
        Organization.objects.count(),
        Product.objects.count(),
        Order.objects.count(),
        PurchaseOrder.objects.count(),
        InventoryMovement.objects.count(),
    )
    call_command("seed_demo", verbosity=0)
    assert counts == (
        Organization.objects.count(),
        Product.objects.count(),
        Order.objects.count(),
        PurchaseOrder.objects.count(),
        InventoryMovement.objects.count(),
    )
