import pytest

from tests.utils import add_member, make_org, make_user


@pytest.fixture(autouse=True)
def _clear_cache():
    from django.core.cache import cache

    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def owner(db):
    return make_user("owner@example.com", "Owner User")


@pytest.fixture
def org(owner):
    return make_org(owner, "Acme Retail")


@pytest.fixture
def manager(org):
    return add_member(org, "manager@example.com", "manager")


@pytest.fixture
def staff(org):
    return add_member(org, "staff@example.com", "staff")


@pytest.fixture
def admin(org):
    return add_member(org, "admin@example.com", "admin")


@pytest.fixture
def other_owner(db):
    return make_user("other@example.com", "Other Owner")


@pytest.fixture
def other_org(other_owner):
    return make_org(other_owner, "Other Corp", slug="other-corp")


@pytest.fixture
def other_member(other_org):
    return add_member(other_org, "other-admin@example.com", "admin")
