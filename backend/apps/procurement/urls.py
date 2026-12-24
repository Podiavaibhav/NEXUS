from rest_framework.routers import DefaultRouter

from .views import PurchaseOrderViewSet

router = DefaultRouter(trailing_slash=True)
router.register("purchase-orders", PurchaseOrderViewSet, basename="purchase-orders")

urlpatterns = router.urls
