from django.http import HttpResponse
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.permissions import OrganizationRolePermission
from apps.common.roles import MANAGEMENT_ROLES
from apps.common.tenancy import get_active_organization

from . import exports, selectors

RANGE_PARAMS = [
    OpenApiParameter("range", str, description="today, 7d, 30d, 90d or custom"),
    OpenApiParameter("date_from", str, description="YYYY-MM-DD (custom range)"),
    OpenApiParameter("date_to", str, description="YYYY-MM-DD (custom range, inclusive)"),
]


class AnalyticsBaseView(APIView):
    permission_classes = [IsAuthenticated, OrganizationRolePermission]
    required_roles = MANAGEMENT_ROLES

    def window(self, request, organization):
        params = request.query_params
        return selectors.resolve_range(
            organization,
            params.get("range", "30d"),
            params.get("date_from"),
            params.get("date_to"),
        )


class AnalyticsOverviewView(AnalyticsBaseView):
    @extend_schema(parameters=RANGE_PARAMS, responses={200: dict}, tags=["analytics"])
    def get(self, request):
        organization = get_active_organization(request)
        window = self.window(request, organization)
        return Response(selectors.overview(organization, window))


class AnalyticsRevenueView(AnalyticsBaseView):
    @extend_schema(parameters=RANGE_PARAMS, responses={200: dict}, tags=["analytics"])
    def get(self, request):
        organization = get_active_organization(request)
        window = self.window(request, organization)
        return Response(
            {
                "range": {
                    "key": window.key,
                    "date_from": window.start_date.isoformat(),
                    "date_to": window.end_date.isoformat(),
                    "timezone": str(window.tz),
                },
                "points": selectors.revenue_trend(organization, window),
            }
        )


class AnalyticsTopProductsView(AnalyticsBaseView):
    @extend_schema(parameters=RANGE_PARAMS, responses={200: dict}, tags=["analytics"])
    def get(self, request):
        organization = get_active_organization(request)
        window = self.window(request, organization)
        return Response(
            {
                "range": {
                    "key": window.key,
                    "date_from": window.start_date.isoformat(),
                    "date_to": window.end_date.isoformat(),
                },
                "results": selectors.top_products(organization, window),
            }
        )


class AnalyticsInventoryView(AnalyticsBaseView):
    @extend_schema(responses={200: dict}, tags=["analytics"])
    def get(self, request):
        organization = get_active_organization(request)
        low_stock = selectors.low_stock_rows(organization)
        return Response(
            {
                "inventory_valuation": str(selectors.inventory_valuation(organization)),
                "low_stock_count": len(low_stock),
                "low_stock": low_stock,
            }
        )


class AnalyticsLowStockView(AnalyticsBaseView):
    @extend_schema(responses={200: dict}, tags=["analytics"])
    def get(self, request):
        organization = get_active_organization(request)
        rows = selectors.low_stock_rows(organization)
        return Response({"count": len(rows), "results": rows})


class ExportOrdersView(AnalyticsBaseView):
    @extend_schema(parameters=RANGE_PARAMS, responses={200: str}, tags=["analytics"])
    def get(self, request):
        organization = get_active_organization(request)
        params = request.query_params
        return exports.export_orders(
            organization, params.get("range", "30d"), params.get("date_from"), params.get("date_to")
        )


class ExportProductsView(AnalyticsBaseView):
    @extend_schema(responses={200: str}, tags=["analytics"])
    def get(self, request):
        return exports.export_products(get_active_organization(request))


class ExportInventoryView(AnalyticsBaseView):
    @extend_schema(responses={200: str}, tags=["analytics"])
    def get(self, request):
        return exports.export_inventory(get_active_organization(request))


class ExportCustomersView(AnalyticsBaseView):
    @extend_schema(responses={200: str}, tags=["analytics"])
    def get(self, request):
        return exports.export_customers(get_active_organization(request))


_ = HttpResponse
