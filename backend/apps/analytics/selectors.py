from collections import defaultdict
from datetime import date, datetime, time, timedelta
from decimal import Decimal
from types import SimpleNamespace
from zoneinfo import ZoneInfo

from django.db.models import Count, DecimalField, ExpressionWrapper, F, Sum
from django.db.models.functions import TruncDay
from django.utils import timezone

from apps.catalog.models import Product
from apps.common.exceptions import DomainError
from apps.common.money import ZERO, money
from apps.inventory.models import InventoryBalance
from apps.orders.models import Order, OrderItem
from apps.orders.services import QUALIFYING_STATUSES
from apps.payments.models import Payment

RANGE_DAYS = {"today": 0, "7d": 6, "30d": 29, "90d": 89}
MAX_FILL_DAYS = 366


def resolve_range(organization, range_key="30d", date_from=None, date_to=None):
    """Resolve a date range to an aware half-open interval [start, end) in org timezone."""
    tz = ZoneInfo(organization.timezone)
    today = timezone.now().astimezone(tz).date()
    if range_key == "custom":
        if not date_from or not date_to:
            raise DomainError("date_from and date_to are required for a custom range.")
        try:
            start_date = date.fromisoformat(str(date_from))
            end_date = date.fromisoformat(str(date_to))
        except ValueError:
            raise DomainError("Use YYYY-MM-DD dates.") from None
        if end_date < start_date:
            raise DomainError("date_to must be on or after date_from.")
    else:
        if range_key not in RANGE_DAYS:
            raise DomainError("Unknown range. Use today, 7d, 30d, 90d or custom.")
        end_date = today
        start_date = today - timedelta(days=RANGE_DAYS[range_key])
    start = datetime.combine(start_date, time.min, tzinfo=tz)
    end = datetime.combine(end_date + timedelta(days=1), time.min, tzinfo=tz)
    return SimpleNamespace(
        key=range_key,
        start=start,
        end=end,
        start_date=start_date,
        end_date=end_date,
        tz=tz,
    )


def _range_orders(organization, window):
    return Order.objects.filter(
        organization=organization, created_at__gte=window.start, created_at__lt=window.end
    )


def low_stock_rows(organization):
    """Products with at least one stock balance whose total available stock is at or
    below the product reorder level. Uses balances across all warehouses in the org."""
    balances = InventoryBalance.objects.filter(
        organization=organization, product__is_active=True
    ).select_related("product", "warehouse")
    totals = defaultdict(lambda: {"on_hand": 0, "reserved": 0, "locations": []})
    products = {}
    for balance in balances:
        entry = totals[balance.product_id]
        entry["on_hand"] += balance.on_hand_quantity
        entry["reserved"] += balance.reserved_quantity
        entry["locations"].append(
            {
                "warehouse_id": str(balance.warehouse_id),
                "warehouse_name": balance.warehouse.name,
                "on_hand_quantity": balance.on_hand_quantity,
                "reserved_quantity": balance.reserved_quantity,
            }
        )
        products[balance.product_id] = balance.product
    rows = []
    for product_id, entry in totals.items():
        product = products[product_id]
        available = entry["on_hand"] - entry["reserved"]
        if available <= product.reorder_level:
            rows.append(
                {
                    "product_id": str(product_id),
                    "name": product.name,
                    "sku": product.sku,
                    "reorder_level": product.reorder_level,
                    "on_hand_quantity": entry["on_hand"],
                    "reserved_quantity": entry["reserved"],
                    "available_quantity": available,
                    "locations": entry["locations"],
                }
            )
    rows.sort(key=lambda row: (row["available_quantity"], row["name"]))
    return rows


def inventory_valuation(organization):
    expression = ExpressionWrapper(
        F("on_hand_quantity") * F("product__cost_price"),
        output_field=DecimalField(max_digits=18, decimal_places=2),
    )
    value = InventoryBalance.objects.filter(organization=organization).aggregate(
        total=Sum(expression)
    )["total"]
    return money(value or ZERO)


def top_products(organization, window, limit=5):
    rows = (
        OrderItem.objects.filter(
            organization=organization,
            order__status__in=QUALIFYING_STATUSES,
            order__created_at__gte=window.start,
            order__created_at__lt=window.end,
        )
        .values("product_id", "name_snapshot", "sku_snapshot")
        .annotate(quantity=Sum("quantity"), revenue=Sum("line_subtotal"))
        .order_by("-revenue", "name_snapshot")[:limit]
    )
    return [
        {
            "product_id": str(row["product_id"]),
            "name": row["name_snapshot"],
            "sku": row["sku_snapshot"],
            "quantity_sold": row["quantity"],
            "revenue": str(money(row["revenue"] or ZERO)),
        }
        for row in rows
    ]


def overview(organization, window):
    orders = _range_orders(organization, window)
    qualifying = orders.filter(status__in=QUALIFYING_STATUSES)
    qualifying_agg = qualifying.aggregate(total=Sum("grand_total"), count=Count("id"))
    revenue = money(qualifying_agg["total"] or ZERO)
    qualifying_count = qualifying_agg["count"] or 0
    orders_count = orders.count()
    average_order_value = money(revenue / qualifying_count) if qualifying_count else ZERO

    payments_total = Payment.objects.filter(
        organization=organization,
        status=Payment.Status.SUCCEEDED,
        created_at__gte=window.start,
        created_at__lt=window.end,
    ).aggregate(total=Sum("amount"))["total"]

    status_counts = {
        row["status"]: row["count"] for row in orders.values("status").annotate(count=Count("id"))
    }
    status_breakdown = [
        {"status": status, "count": status_counts.get(status, 0)} for status in Order.Status.values
    ]

    low_stock = low_stock_rows(organization)
    recent_orders = [
        {
            "id": str(order.id),
            "order_number": order.order_number,
            "customer_name": order.customer.name,
            "warehouse_code": order.warehouse.code,
            "status": order.status,
            "grand_total": str(order.grand_total),
            "currency_code": order.currency_code,
            "created_at": order.created_at,
        }
        for order in orders.select_related("customer", "warehouse").order_by("-created_at")[:5]
    ]

    return {
        "range": {
            "key": window.key,
            "date_from": window.start_date.isoformat(),
            "date_to": window.end_date.isoformat(),
            "timezone": str(window.tz),
        },
        "metrics": {
            "revenue": str(revenue),
            "orders_count": orders_count,
            "qualifying_orders_count": qualifying_count,
            "average_order_value": str(average_order_value),
            "successful_payments_total": str(money(payments_total or ZERO)),
            "low_stock_count": len(low_stock),
            "inventory_valuation": str(inventory_valuation(organization)),
        },
        "definitions": {
            "revenue": (
                "Sum of grand_total for orders in CONFIRMED, PROCESSING, SHIPPED or "
                "DELIVERED status, by order creation date."
            ),
            "orders_count": "All orders created in the range, any status.",
            "average_order_value": "Revenue divided by qualifying orders.",
            "successful_payments_total": "Sum of SUCCEEDED sandbox payments created in the range.",
            "inventory_valuation": (
                "Sum of on-hand quantity x current product cost price (estimate, not in range)."
            ),
            "low_stock": (
                "Active products with a stock balance where total available stock is at or "
                "below the reorder level."
            ),
        },
        "order_status_breakdown": status_breakdown,
        "recent_orders": recent_orders,
        "low_stock": low_stock[:10],
    }


def revenue_trend(organization, window):
    rows = (
        _range_orders(organization, window)
        .filter(status__in=QUALIFYING_STATUSES)
        .annotate(day=TruncDay("created_at", tzinfo=window.tz))
        .values("day")
        .annotate(revenue=Sum("grand_total"), orders=Count("id"))
        .order_by("day")
    )
    by_day = {row["day"].date().isoformat(): row for row in rows if row["day"] is not None}
    total_days = (window.end_date - window.start_date).days + 1
    if total_days > MAX_FILL_DAYS:
        points = [
            {
                "date": row["day"].date().isoformat(),
                "revenue": str(money(row["revenue"] or ZERO)),
                "orders": row["orders"],
            }
            for row in rows
            if row["day"] is not None
        ]
        return points
    points = []
    current = window.start_date
    while current <= window.end_date:
        row = by_day.get(current.isoformat())
        points.append(
            {
                "date": current.isoformat(),
                "revenue": str(money(row["revenue"] or ZERO)) if row else str(ZERO),
                "orders": row["orders"] if row else 0,
            }
        )
        current += timedelta(days=1)
    return points


_ = (Decimal, Product)
