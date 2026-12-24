from rest_framework.routers import DefaultRouter

from .views import PaymentViewSet

router = DefaultRouter(trailing_slash=True)
router.register("payments", PaymentViewSet, basename="payments")

urlpatterns = router.urls
