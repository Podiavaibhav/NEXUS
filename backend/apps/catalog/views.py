import django_filters
from drf_spectacular.utils import extend_schema
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.audit.services import log_action
from apps.common.roles import ALL_ROLES, MANAGEMENT_ROLES
from apps.common.viewsets import OrgScopedModelViewSet

from .models import Category, Product
from .serializers import CategorySerializer, ProductSerializer


class CategoryViewSet(OrgScopedModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    filterset_fields = ["is_active"]
    search_fields = ["name", "description"]
    ordering_fields = ["name", "created_at"]
    ordering = ["name"]

    def get_required_roles(self):
        if self.action in ("list", "retrieve"):
            return ALL_ROLES
        return MANAGEMENT_ROLES


class ProductFilter(django_filters.FilterSet):
    category = django_filters.UUIDFilter(field_name="category_id")
    is_active = django_filters.BooleanFilter()
    search = django_filters.CharFilter(method="filter_search")

    class Meta:
        model = Product
        fields = ["category", "is_active"]

    def filter_search(self, queryset, name, value):
        return queryset.filter(name__icontains=value) | queryset.filter(sku__icontains=value)


class ProductViewSet(OrgScopedModelViewSet):
    queryset = Product.objects.select_related("category").all()
    serializer_class = ProductSerializer
    filterset_class = ProductFilter
    search_fields = ["name", "sku", "description"]
    ordering_fields = ["name", "sku", "selling_price", "created_at"]
    ordering = ["name"]

    def get_required_roles(self):
        if self.action in ("list", "retrieve"):
            return ALL_ROLES
        return MANAGEMENT_ROLES

    def perform_destroy(self, instance):
        log_action(
            organization=instance.organization,
            actor=self.request.user,
            action="product.deleted",
            resource_type="product",
            resource_id=instance.id,
            metadata={"name": instance.name, "sku": instance.sku},
        )
        instance.delete()

    @extend_schema(request=None, responses={200: ProductSerializer}, tags=["products"])
    @action(detail=True, methods=["post"])
    def archive(self, request, pk=None):
        product = self.get_object()
        product.is_active = False
        product.save(update_fields=["is_active", "updated_at"])
        log_action(
            organization=product.organization,
            actor=request.user,
            action="product.archived",
            resource_type="product",
            resource_id=product.id,
            metadata={"name": product.name, "sku": product.sku},
        )
        return Response(self.get_serializer(product).data)

    @extend_schema(request=None, responses={200: ProductSerializer}, tags=["products"])
    @action(detail=True, methods=["post"])
    def unarchive(self, request, pk=None):
        product = self.get_object()
        product.is_active = True
        product.save(update_fields=["is_active", "updated_at"])
        log_action(
            organization=product.organization,
            actor=request.user,
            action="product.unarchived",
            resource_type="product",
            resource_id=product.id,
            metadata={"name": product.name, "sku": product.sku},
        )
        return Response(self.get_serializer(product).data)
