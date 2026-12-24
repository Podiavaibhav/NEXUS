from django.urls import path

from .views import (
    AnalyticsInventoryView,
    AnalyticsLowStockView,
    AnalyticsOverviewView,
    AnalyticsRevenueView,
    AnalyticsTopProductsView,
    ExportCustomersView,
    ExportInventoryView,
    ExportOrdersView,
    ExportProductsView,
)

urlpatterns = [
    path("analytics/overview/", AnalyticsOverviewView.as_view(), name="analytics-overview"),
    path("analytics/revenue/", AnalyticsRevenueView.as_view(), name="analytics-revenue"),
    path(
        "analytics/top-products/", AnalyticsTopProductsView.as_view(), name="analytics-top-products"
    ),
    path("analytics/inventory/", AnalyticsInventoryView.as_view(), name="analytics-inventory"),
    path("analytics/low-stock/", AnalyticsLowStockView.as_view(), name="analytics-low-stock"),
    path("exports/orders/", ExportOrdersView.as_view(), name="export-orders"),
    path("exports/products/", ExportProductsView.as_view(), name="export-products"),
    path("exports/inventory/", ExportInventoryView.as_view(), name="export-inventory"),
    path("exports/customers/", ExportCustomersView.as_view(), name="export-customers"),
]
