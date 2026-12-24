import random
import uuid
from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.audit.services import log_action
from apps.catalog.models import Category, Product
from apps.customers.models import Address, Customer
from apps.inventory.models import InventoryMovement
from apps.inventory.services import adjust_stock
from apps.orders import services as order_services
from apps.organizations.models import Membership, Organization
from apps.payments import services as payment_services
from apps.procurement import services as procurement_services
from apps.suppliers.models import Supplier
from apps.warehouses.models import Warehouse

DEMO_PASSWORD = "NexusDemo123!"

PRODUCTS = [
    ("Aurora Wireless Headphones", "ELC-001", "Electronics", 1850, 2999),
    ("Orbit Bluetooth Speaker", "ELC-002", "Electronics", 1200, 1999),
    ("Pulse Smart Watch", "ELC-003", "Electronics", 2900, 4499),
    ("Volt Fast Charger 65W", "ELC-004", "Electronics", 650, 1099),
    ("Lumen Desk Lamp", "ELC-005", "Electronics", 780, 1299),
    ("Meridian Ceramic Mug", "HOM-001", "Home & Kitchen", 180, 349),
    ("Terra Cast Iron Pan", "HOM-002", "Home & Kitchen", 1100, 1899),
    ("Nimbus Cotton Throw", "HOM-003", "Home & Kitchen", 520, 999),
    ("Harbor Glass Bottle", "HOM-004", "Home & Kitchen", 240, 449),
    ("Willow Storage Basket", "HOM-005", "Home & Kitchen", 310, 599),
    ("Atlas Laptop Backpack", "OFF-001", "Office Supplies", 890, 1599),
    ("Ledger Hardcover Notebook", "OFF-002", "Office Supplies", 160, 329),
    ("Precision Gel Pen Set", "OFF-003", "Office Supplies", 120, 249),
    ("Vista Desk Organizer", "OFF-004", "Office Supplies", 420, 749),
    ("Summit Whiteboard Marker", "OFF-005", "Office Supplies", 60, 129),
    ("Contour Training Tee", "APP-001", "Apparel", 340, 699),
    ("Ridge Cargo Shorts", "APP-002", "Apparel", 520, 999),
    ("Basecamp Fleece Jacket", "APP-003", "Apparel", 1350, 2399),
    ("Coast Canvas Cap", "APP-004", "Apparel", 210, 449),
    ("Trail Wool Socks", "APP-005", "Apparel", 140, 299),
]

CATEGORIES = [
    ("Electronics", "Devices and accessories for everyday work and home."),
    ("Home & Kitchen", "Durable essentials for the home and kitchen."),
    ("Office Supplies", "Stationery and desk organisation products."),
    ("Apparel", "Everyday clothing and accessories."),
    ("Seasonal", "Limited seasonal products reserved for future ranges."),
]

CUSTOMERS = [
    ("Harborview Retail", "orders@harborview.example", "9810010001", "Mumbai", "Maharashtra"),
    ("Northline Traders", "buying@northline.example", "9810010002", "Pune", "Maharashtra"),
    ("Cedar & Co.", "hello@cedarco.example", "9810010003", "Bengaluru", "Karnataka"),
    ("Bluepeak Stores", "ops@bluepeak.example", "9810010004", "Hyderabad", "Telangana"),
    ("Sundial Market", "team@sundial.example", "9810010005", "Chennai", "Tamil Nadu"),
    ("Kestrel Wholesale", "desk@kestrel.example", "9810010006", "Delhi", "Delhi"),
    ("Marlowe Gifts", "orders@marlowe.example", "9810010007", "Jaipur", "Rajasthan"),
    ("Lantern House", "shop@lantern.example", "9810010008", "Kochi", "Kerala"),
    ("Quarry Outfitters", "sales@quarry.example", "9810010009", "Ahmedabad", "Gujarat"),
    ("Pinecrest Living", "care@pinecrest.example", "9810010010", "Kolkata", "West Bengal"),
]

SUPPLIERS = [
    ("Kaveri Electronics Supply", "Ramesh Iyer", "sales@kaveri-supply.example", "9820020001"),
    ("Deccan Home Goods", "Priya Nair", "orders@deccan-home.example", "9820020002"),
    ("Ganga Office Depot", "Amit Verma", "team@ganga-depot.example", "9820020003"),
    ("Western Threads", "Neha Kulkarni", "dispatch@western-threads.example", "9820020004"),
    ("Eastern Trading House", "Sourav Das", "trade@eastern-house.example", "9820020005"),
]


class Command(BaseCommand):
    help = "Seed deterministic demo organizations, users and records. Safe to rerun."

    def _user(self, email, display_name):
        user = User.objects.filter(email=email).first()
        if user:
            return user
        return User.objects.create_user(
            email=email, password=DEMO_PASSWORD, display_name=display_name
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if Organization.objects.filter(slug="nexus-demo").exists():
            self.stdout.write(
                self.style.WARNING("Demo data already exists (nexus-demo). Skipping.")
            )
            return

        rng = random.Random(42)

        owner = self._user("owner@nexus.demo", "Demo Owner")
        manager = self._user("manager@nexus.demo", "Demo Manager")
        staff = self._user("staff@nexus.demo", "Demo Staff")

        org = Organization.objects.create(
            name="Nexus Demo Retail",
            slug="nexus-demo",
            business_type="retail",
            timezone="Asia/Kolkata",
            currency_code="INR",
        )
        Membership.objects.create(organization=org, user=owner, role="owner")
        Membership.objects.create(organization=org, user=manager, role="manager")
        Membership.objects.create(organization=org, user=staff, role="staff")
        log_action(
            organization=org,
            actor=owner,
            action="organization.created",
            resource_type="organization",
            resource_id=org.id,
            metadata={"name": org.name, "source": "seed_demo"},
        )

        # Second tenant used to demonstrate tenant isolation.
        owner_two = self._user("owner@nexus-two.demo", "Second Tenant Owner")
        org_two = Organization.objects.create(
            name="Second Tenant Traders",
            slug="nexus-demo-two",
            business_type="wholesale",
            timezone="Asia/Kolkata",
            currency_code="INR",
        )
        Membership.objects.create(organization=org_two, user=owner_two, role="owner")
        log_action(
            organization=org_two,
            actor=owner_two,
            action="organization.created",
            resource_type="organization",
            resource_id=org_two.id,
            metadata={"name": org_two.name, "source": "seed_demo"},
        )

        warehouses = [
            Warehouse.objects.create(
                organization=org,
                name="Mumbai Central",
                code="MUM-01",
                line1="14 Marine Drive",
                city="Mumbai",
                state="Maharashtra",
                postal_code="400001",
            ),
            Warehouse.objects.create(
                organization=org,
                name="Pune Distribution",
                code="PNQ-01",
                line1="8 Hinjewadi Road",
                city="Pune",
                state="Maharashtra",
                postal_code="411057",
            ),
            Warehouse.objects.create(
                organization=org,
                name="Bengaluru Overflow",
                code="BLR-01",
                line1="22 Whitefield Main",
                city="Bengaluru",
                state="Karnataka",
                postal_code="560066",
            ),
        ]

        categories = {}
        for name, description in CATEGORIES:
            categories[name] = Category.objects.create(
                organization=org,
                name=name,
                slug=name.lower().replace(" & ", "-").replace(" ", "-"),
                description=description,
            )

        products = []
        for name, sku, category_name, cost, price in PRODUCTS:
            reorder_level = 10 if sku in {"HOM-003", "HOM-005", "APP-004", "APP-005"} else 6
            products.append(
                Product.objects.create(
                    organization=org,
                    category=categories[category_name],
                    name=name,
                    sku=sku,
                    description=f"{name} from the NEXUS demo catalogue.",
                    cost_price=Decimal(str(cost)),
                    selling_price=Decimal(str(price)),
                    reorder_level=reorder_level,
                )
            )

        # Opening stock and a few audited adjustments.
        low_stock_skus = {"HOM-003", "HOM-005", "APP-004", "APP-005"}
        for index, product in enumerate(products):
            qty_main = rng.randint(25, 70)
            adjust_stock(
                organization=org,
                warehouse=warehouses[0],
                product=product,
                movement_type=InventoryMovement.Type.OPENING,
                quantity=qty_main,
                reason="Opening stock recorded during demo setup",
                actor=manager,
            )
            qty_pune = rng.randint(8, 30)
            adjust_stock(
                organization=org,
                warehouse=warehouses[1],
                product=product,
                movement_type=InventoryMovement.Type.OPENING,
                quantity=qty_pune,
                reason="Opening stock recorded during demo setup",
                actor=manager,
            )
            if product.sku in low_stock_skus:
                # Bring the Mumbai balance down to a low level so low-stock alerts appear.
                adjustment_out = max(0, qty_main - 4)
                if adjustment_out:
                    adjust_stock(
                        organization=org,
                        warehouse=warehouses[0],
                        product=product,
                        movement_type=InventoryMovement.Type.ADJUSTMENT_OUT,
                        quantity=adjustment_out,
                        reason="Demo stock reduction to show low-stock alerts",
                        actor=manager,
                    )
            elif index % 7 == 0:
                adjust_stock(
                    organization=org,
                    warehouse=warehouses[2],
                    product=product,
                    movement_type=InventoryMovement.Type.ADJUSTMENT_IN,
                    quantity=5,
                    reason="Cycle count surplus found during demo setup",
                    actor=manager,
                )

        customers = []
        for name, email, phone, city, state in CUSTOMERS:
            customer = Customer.objects.create(
                organization=org,
                name=name,
                email=email,
                phone=phone,
                notes="Demo customer account.",
            )
            Address.objects.create(
                organization=org,
                customer=customer,
                address_type=Address.Type.SHIPPING,
                line1="Unit 4, Commerce Park",
                city=city,
                state=state,
                postal_code="400001",
                country="India",
                is_default=True,
            )
            customers.append(customer)

        suppliers = [
            Supplier.objects.create(
                organization=org,
                name=name,
                contact_name=contact,
                email=email,
                phone=phone,
                address="Industrial Estate, India",
                notes="Demo supplier.",
            )
            for name, contact, email, phone in SUPPLIERS
        ]

        def line(index):
            product = products[index % len(products)]
            return {"product": product.id, "quantity": rng.choice([1, 1, 2, 3])}

        def create_and_advance(target, customer, indexes, actor=manager):
            order = order_services.create_order(
                organization=org,
                actor=actor,
                warehouse_id=warehouses[0].id,
                customer_id=customer.id,
                items=[line(index) for index in indexes],
                notes="Demo order",
            )
            if target == "pending":
                return order
            if target == "failed":
                payment_services.fail_payment(
                    organization=org,
                    order_id=order.id,
                    actor=actor,
                    idempotency_key=f"seed-fail-{uuid.uuid4()}",
                    reason="Simulated sandbox decline",
                )
                return order
            if target == "cancelled":
                order_services.cancel_order(
                    organization=org,
                    order_id=order.id,
                    actor=actor,
                    reason="Demo cancellation",
                )
                return order
            payment_services.confirm_payment(
                organization=org,
                order_id=order.id,
                actor=actor,
                idempotency_key=f"seed-pay-{uuid.uuid4()}",
            )
            if target == "confirmed":
                return order
            order_services.start_processing(organization=org, order_id=order.id, actor=actor)
            if target == "processing":
                return order
            order_services.ship_order(organization=org, order_id=order.id, actor=actor)
            if target == "shipped":
                return order
            order_services.deliver_order(organization=org, order_id=order.id, actor=actor)
            return order

        create_and_advance("delivered", customers[0], [0, 5], actor=staff)
        create_and_advance("delivered", customers[1], [1, 11, 16], actor=staff)
        create_and_advance("delivered", customers[2], [12, 13], actor=manager)
        create_and_advance("shipped", customers[3], [2, 6], actor=staff)
        create_and_advance("processing", customers[4], [10, 14], actor=manager)
        create_and_advance("confirmed", customers[5], [17, 18], actor=staff)
        create_and_advance("confirmed", customers[6], [3, 4, 7], actor=manager)
        create_and_advance("failed", customers[7], [8], actor=staff)
        create_and_advance("failed", customers[8], [19, 9], actor=manager)
        create_and_advance("pending", customers[9], [15], actor=staff)
        create_and_advance("pending", customers[0], [11, 12], actor=manager)
        create_and_advance("cancelled", customers[1], [1], actor=staff)
        create_and_advance("cancelled", customers[2], [9], actor=manager)

        # Purchase orders: draft, ordered, partially received, received.
        today = timezone.localdate()
        procurement_services.create_purchase_order(
            organization=org,
            actor=manager,
            supplier_id=suppliers[0].id,
            warehouse_id=warehouses[0].id,
            items=[
                {"product": products[0].id, "quantity": 25},
                {"product": products[1].id, "quantity": 20},
            ],
            expected_delivery_date=today + timedelta(days=10),
            notes="Demo draft purchase order",
        )
        po_ordered = procurement_services.create_purchase_order(
            organization=org,
            actor=manager,
            supplier_id=suppliers[1].id,
            warehouse_id=warehouses[1].id,
            items=[{"product": products[5].id, "quantity": 40}],
            expected_delivery_date=today + timedelta(days=2),
            notes="Demo ordered purchase order",
        )
        procurement_services.submit_purchase_order(
            organization=org, actor=manager, purchase_order_id=po_ordered.id
        )

        po_partial = procurement_services.create_purchase_order(
            organization=org,
            actor=manager,
            supplier_id=suppliers[2].id,
            warehouse_id=warehouses[0].id,
            items=[
                {"product": products[11].id, "quantity": 30},
                {"product": products[12].id, "quantity": 20},
            ],
            expected_delivery_date=today + timedelta(days=4),
            notes="Demo partial receipt purchase order",
        )
        procurement_services.submit_purchase_order(
            organization=org, actor=manager, purchase_order_id=po_partial.id
        )
        po_partial = po_partial.__class__.objects.prefetch_related("items").get(id=po_partial.id)
        first_item = po_partial.items.first()
        procurement_services.receive_goods(
            organization=org,
            actor=manager,
            purchase_order_id=po_partial.id,
            idempotency_key=f"seed-receive-{uuid.uuid4()}",
            lines=[{"item": first_item.id, "quantity": 10}],
            notes="Demo partial delivery",
        )

        po_received = procurement_services.create_purchase_order(
            organization=org,
            actor=manager,
            supplier_id=suppliers[3].id,
            warehouse_id=warehouses[0].id,
            items=[{"product": products[16].id, "quantity": 15}],
            notes="Demo fully received purchase order",
        )
        procurement_services.submit_purchase_order(
            organization=org, actor=manager, purchase_order_id=po_received.id
        )
        received_item = po_received.items.first()
        procurement_services.receive_goods(
            organization=org,
            actor=manager,
            purchase_order_id=po_received.id,
            idempotency_key=f"seed-receive-{uuid.uuid4()}",
            lines=[{"item": received_item.id, "quantity": 15}],
            notes="Demo full delivery",
        )

        # A small second-tenant dataset for isolation checks.
        seed_two_wh = Warehouse.objects.create(
            organization=org_two, name="Second Tenant Hub", code="TWO-01", city="Delhi"
        )
        seed_two_cat = Category.objects.create(
            organization=org_two, name="Second Tenant Goods", slug="second-tenant-goods"
        )
        seed_two_product = Product.objects.create(
            organization=org_two,
            category=seed_two_cat,
            name="Second Tenant Sample Product",
            sku="TWO-001",
            cost_price=Decimal("100.00"),
            selling_price=Decimal("150.00"),
            reorder_level=5,
        )
        adjust_stock(
            organization=org_two,
            warehouse=seed_two_wh,
            product=seed_two_product,
            movement_type=InventoryMovement.Type.OPENING,
            quantity=12,
            reason="Opening stock for second tenant demo",
            actor=owner_two,
        )

        self.stdout.write(self.style.SUCCESS("Demo data created."))
        self.stdout.write(
            "Organizations: Nexus Demo Retail (nexus-demo), Second Tenant Traders (nexus-demo-two)"
        )
        self.stdout.write(f"Password for all demo users: {DEMO_PASSWORD}")
        self.stdout.write("  owner@nexus.demo / manager@nexus.demo / staff@nexus.demo")
        self.stdout.write("  owner@nexus-two.demo (second tenant)")
