from rest_framework.routers import DefaultRouter

from .views import WarehouseViewSet

router = DefaultRouter(trailing_slash=True)
router.register("warehouses", WarehouseViewSet, basename="warehouses")

urlpatterns = router.urls
