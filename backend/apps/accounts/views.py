from django.conf import settings
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from apps.common.http import verify_origin

from .cookies import clear_refresh_cookie, set_refresh_cookie
from .models import User
from .serializers import LoginSerializer, MeSerializer, RegisterSerializer, UserSerializer


def issue_tokens(user):
    refresh = RefreshToken.for_user(user)
    return str(refresh), str(refresh.access_token)


class RegisterView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    @extend_schema(request=RegisterSerializer, responses={201: MeSerializer}, tags=["auth"])
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        refresh, access = issue_tokens(user)
        response = Response(
            {"access": access, "user": MeSerializer(user, context={"request": request}).data},
            status=status.HTTP_201_CREATED,
        )
        set_refresh_cookie(response, refresh)
        return response


class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    @extend_schema(request=LoginSerializer, responses={200: MeSerializer}, tags=["auth"])
    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        refresh, access = issue_tokens(user)
        response = Response(
            {"access": access, "user": MeSerializer(user, context={"request": request}).data}
        )
        set_refresh_cookie(response, refresh)
        return response


class RefreshView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(request=None, responses={200: MeSerializer}, tags=["auth"])
    def post(self, request):
        verify_origin(request)
        raw_token = request.COOKIES.get(settings.AUTH_REFRESH_COOKIE_NAME)
        if not raw_token:
            raise AuthenticationFailed("Refresh cookie is missing.")
        try:
            refresh = RefreshToken(raw_token)
        except TokenError:
            raise AuthenticationFailed("Refresh token is invalid or expired.") from None
        try:
            user = User.objects.get(id=refresh["user_id"], is_active=True)
        except (User.DoesNotExist, KeyError):
            raise AuthenticationFailed("Account is not active.") from None
        try:
            refresh.blacklist()
        except TokenError:
            raise AuthenticationFailed("Refresh token is invalid or expired.") from None
        new_refresh, access = issue_tokens(user)
        response = Response(
            {"access": access, "user": MeSerializer(user, context={"request": request}).data}
        )
        set_refresh_cookie(response, new_refresh)
        return response


class LogoutView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(request=None, responses={200: dict}, tags=["auth"])
    def post(self, request):
        verify_origin(request)
        raw_token = request.COOKIES.get(settings.AUTH_REFRESH_COOKIE_NAME)
        if raw_token:
            try:
                RefreshToken(raw_token).blacklist()
            except TokenError:
                pass
        response = Response({"detail": "Signed out."})
        clear_refresh_cookie(response)
        return response


class MeView(APIView):
    permission_classes = [IsAuthenticated]
    required_roles = None

    @extend_schema(responses={200: MeSerializer}, tags=["auth"])
    def get(self, request):
        return Response(MeSerializer(request.user, context={"request": request}).data)

    @extend_schema(request=UserSerializer, responses={200: MeSerializer}, tags=["auth"])
    def patch(self, request):
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(MeSerializer(request.user, context={"request": request}).data)
