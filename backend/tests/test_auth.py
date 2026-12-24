import pytest
from django.conf import settings
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient

from apps.accounts.models import User
from tests.utils import PASSWORD, api_client, make_user

pytestmark = pytest.mark.django_db


def register_payload(email="new@example.com"):
    return {"display_name": "New User", "email": email, "password": "StrongPass123"}


def test_register_creates_user_and_sets_http_only_cookie():
    client = APIClient()
    response = client.post(
        "/api/v1/auth/register/", register_payload("New@Example.com"), format="json"
    )
    assert response.status_code == 201
    assert response.data["user"]["email"] == "new@example.com"
    assert response.data["access"]
    assert User.objects.filter(email="new@example.com").exists()
    cookie = response.cookies[settings.AUTH_REFRESH_COOKIE_NAME]
    assert cookie["httponly"] is True
    assert cookie["samesite"] == "Lax"
    assert cookie["path"] == "/api/v1/auth/"


def test_register_rejects_duplicate_email_case_insensitive():
    make_user("dup@example.com")
    response = APIClient().post(
        "/api/v1/auth/register/", register_payload("DUP@example.com"), format="json"
    )
    assert response.status_code == 400
    assert User.objects.filter(email="dup@example.com").count() == 1


def test_register_rejects_weak_password():
    response = APIClient().post(
        "/api/v1/auth/register/",
        {"display_name": "Weak User", "email": "weak@example.com", "password": "123"},
        format="json",
    )
    assert response.status_code == 400
    assert not User.objects.filter(email="weak@example.com").exists()


def test_login_invalid_credentials_rejected():
    make_user("login@example.com")
    response = APIClient().post(
        "/api/v1/auth/token/",
        {"email": "login@example.com", "password": "WrongPass123"},
        format="json",
    )
    assert response.status_code == 401


def test_login_refresh_rotation_and_blacklist():
    make_user("login@example.com")
    client = APIClient()
    login = client.post(
        "/api/v1/auth/token/", {"email": "login@example.com", "password": PASSWORD}, format="json"
    )
    assert login.status_code == 200
    old_cookie = login.cookies[settings.AUTH_REFRESH_COOKIE_NAME].value
    assert login.data["access"]

    refresh = client.post("/api/v1/auth/token/refresh/", {}, format="json")
    assert refresh.status_code == 200
    new_cookie = refresh.cookies[settings.AUTH_REFRESH_COOKIE_NAME].value
    assert new_cookie != old_cookie
    assert refresh.data["access"]

    # The rotated (old) refresh token is blacklisted and cannot be reused.
    replay = APIClient()
    replay.cookies[settings.AUTH_REFRESH_COOKIE_NAME] = old_cookie
    replay_response = replay.post("/api/v1/auth/token/refresh/", {}, format="json")
    assert replay_response.status_code == 401


def test_refresh_requires_cookie():
    response = APIClient().post("/api/v1/auth/token/refresh/", {}, format="json")
    assert response.status_code == 401


def test_logout_revokes_refresh_cookie():
    make_user("logout@example.com")
    client = APIClient()
    client.post(
        "/api/v1/auth/token/", {"email": "logout@example.com", "password": PASSWORD}, format="json"
    )
    raw_cookie = client.cookies[settings.AUTH_REFRESH_COOKIE_NAME].value
    logout = client.post("/api/v1/auth/logout/", {}, format="json")
    assert logout.status_code == 200

    replay = APIClient()
    replay.cookies[settings.AUTH_REFRESH_COOKIE_NAME] = raw_cookie
    assert replay.post("/api/v1/auth/token/refresh/", {}, format="json").status_code == 401


def test_me_requires_authentication_and_returns_memberships(owner, org):
    assert APIClient().get("/api/v1/auth/me/").status_code == 401
    response = api_client(owner).get("/api/v1/auth/me/")
    assert response.status_code == 200
    assert response.data["email"] == "owner@example.com"
    assert len(response.data["organizations"]) == 1
    assert response.data["organizations"][0]["role"] == "owner"
    assert response.data["organizations"][0]["id"] == str(org.id)


def test_me_patch_display_name(owner):
    response = api_client(owner).patch(
        "/api/v1/auth/me/", {"display_name": "Renamed"}, format="json"
    )
    assert response.status_code == 200
    assert response.data["display_name"] == "Renamed"


def test_login_is_rate_limited():
    from unittest import mock

    from rest_framework.throttling import ScopedRateThrottle

    make_user("limit@example.com")
    cache.clear()
    with mock.patch.dict(
        ScopedRateThrottle.THROTTLE_RATES, {"auth": "2/min", "invite": "100/hour"}
    ):
        client = APIClient()
        payload = {"email": "limit@example.com", "password": "WrongPass123"}
        assert client.post("/api/v1/auth/token/", payload, format="json").status_code == 401
        assert client.post("/api/v1/auth/token/", payload, format="json").status_code == 401
        assert client.post("/api/v1/auth/token/", payload, format="json").status_code == 429
