from django.urls import path

from .views import InventoryBalanceListView, MovementListView, StockAdjustmentView

urlpatterns = [
    path("inventory/", InventoryBalanceListView.as_view(), name="inventory-list"),
    path("inventory/adjustments/", StockAdjustmentView.as_view(), name="inventory-adjustments"),
    path("inventory/movements/", MovementListView.as_view(), name="inventory-movements"),
]
