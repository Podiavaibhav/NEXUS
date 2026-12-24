import csv

from django.http import HttpResponse
from django.utils import timezone

from apps.catalog.models import Product
from apps.customers.models import Customer
from apps.inventory.models import InventoryBalance

from .selectors import _range_orders, low_stock_rows, resolve_range

DANGEROUS_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def _safe(value):
    if value is None:
        return ""
    text = str(value)
    if text.startswith(DANGEROUS_PREFIXES):
        return "'" + text
    return text


def _csv_response(filename: str, header, rows) -> HttpResponse:
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    writer = csv.writer(response)
    writer.writerow(header)
    for row in rows:
        writer.writerow([_safe(value) for value in row])
    return response


def export_orders(organization, range_key="30d", date_from=None, date_to=None):
    window = resolve_range(organization, range_key, date_from, date_to)
    orders = (
        _range_orders(organization, window)
        .select_related("customer", "warehouse")
        .order_by("-created_at")
    )
    tz = window.tz
    rows = (
        (
            order.order_number,
            timezone.localtime(order.created_at, tz).isoformat(),
            order.customer.name,
            order.warehouse.code,
            order.status,
            order.currency_code,
            order.subtotal,
            order.discount_total,
            order.tax_total,
            order.grand_total,
        )
        for order in orders
    )
    return _csv_response(
        "nexus-orders.csv",
        [
            "order_number",
            "created_at",
            "customer",
            "warehouse_code",
            "status",
            "currency_code",
            "subtotal",
            "discount_total",
            "tax_total",
            "grand_total",
        ],
        rows,
    )


def export_products(organization):
    products = (
        Product.objects.filter(organization=organization)
        .select_related("category")
        .order_by("name")
    )
    rows = (
        (
            product.sku,
            product.name,
            product.category.name,
            product.cost_price,
            product.selling_price,
            product.reorder_level,
            "active" if product.is_active else "archived",
        )
        for product in products
    )
    return _csv_response(
        "nexus-products.csv",
        ["sku", "name", "category", "cost_price", "selling_price", "reorder_level", "status"],
        rows,
    )


def export_inventory(organization):
    balances = (
        InventoryBalance.objects.filter(organization=organization)
        .select_related("warehouse", "product")
        .order_by("warehouse__name", "product__name")
    )
    rows = (
        (
            balance.warehouse.code,
            balance.warehouse.name,
            balance.product.sku,
            balance.product.name,
            balance.on_hand_quantity,
            balance.reserved_quantity,
            balance.on_hand_quantity - balance.reserved_quantity,
            balance.product.reorder_level,
        )
        for balance in balances
    )
    return _csv_response(
        "nexus-inventory.csv",
        [
            "warehouse_code",
            "warehouse_name",
            "sku",
            "product",
            "on_hand_quantity",
            "reserved_quantity",
            "available_quantity",
            "reorder_level",
        ],
        rows,
    )


def export_low_stock(organization):
    rows = (
        (
            row["sku"],
            row["name"],
            row["on_hand_quantity"],
            row["reserved_quantity"],
            row["available_quantity"],
            row["reorder_level"],
        )
        for row in low_stock_rows(organization)
    )
    return _csv_response(
        "nexus-low-stock.csv",
        [
            "sku",
            "product",
            "on_hand_quantity",
            "reserved_quantity",
            "available_quantity",
            "reorder_level",
        ],
        rows,
    )


def export_customers(organization):
    customers = Customer.objects.filter(organization=organization).order_by("name")
    rows = (
        (
            customer.name,
            customer.email,
            customer.phone,
            customer.orders.count(),
            timezone.localtime(customer.created_at).date().isoformat(),
        )
        for customer in customers
    )
    return _csv_response(
        "nexus-customers.csv",
        ["name", "email", "phone", "orders_count", "created_on"],
        rows,
    )
