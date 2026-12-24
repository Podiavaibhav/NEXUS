from rest_framework.routers import DefaultRouter

from .views import SupplierViewSet

router = DefaultRouter(trailing_slash=True)
router.register("suppliers", SupplierViewSet, basename="suppliers")

urlpatterns = router.urls
