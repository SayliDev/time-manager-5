from datetime import datetime, timezone
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.services.password_expiry import is_password_expired
from core.security import create_access_token

client = TestClient(app)


def test_password_is_expired_the_day_after_the_renewal_date():
    changed = datetime(2026, 6, 9, 8, 0, tzinfo=timezone.utc)
    still_valid = datetime(2026, 12, 9, 12, 0, tzinfo=timezone.utc)
    too_old = datetime(2026, 12, 10, 0, 30, tzinfo=timezone.utc)

    assert not is_password_expired(None, months=6, now=too_old)
    assert not is_password_expired(changed, months=6, now=still_valid)
    assert is_password_expired(changed, months=6, now=too_old)
    assert not is_password_expired(changed, months=6, now=too_old, role="admin")


def test_login_with_an_old_password_returns_a_reset_token():
    user = {
        "id_user": 16,
        "email": "emma.bernard.demo@example.com",
        "role": "employe",
        "desactive_at": None,
        "password_set_at": datetime(2020, 1, 1, tzinfo=timezone.utc),
    }
    with (
        patch("app.routers.auth_routers.get_user_by_email", return_value=user),
        patch("app.routers.auth_routers.verify_password", return_value=True),
        patch("app.routers.auth_routers.get_password_hash_by_id", return_value="hash"),
        patch("app.services.password_expiry.get_password_renewal_months", return_value=6),
        patch("app.routers.auth_routers.create_reset_token", return_value="reset-tok"),
    ):
        response = client.post(
            "/api/auth/login",
            data={"username": user["email"], "password": "Admin1234"},
        )

    assert response.status_code == 403
    assert response.json()["detail"] == {
        "code": "password_expired",
        "reset_token": "reset-tok",
    }


def test_expired_session_cannot_open_the_profile():
    user = {
        "id_user": 4,
        "email": "emma.bernard.demo@example.com",
        "role": "employe",
        "desactive_at": None,
        "password_set_at": datetime(2020, 1, 1, tzinfo=timezone.utc),
    }
    token = create_access_token({"sub": "4"})
    with (
        patch("app.dependencies.get_user_by_id", return_value=user),
        patch("app.services.password_expiry.get_password_renewal_months", return_value=6),
    ):
        response = client.get("/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 401
    assert response.json()["detail"] == "Mot de passe expiré"


def test_admin_login_ignores_an_old_password():
    user = {
        "id_user": 16,
        "email": "admin@timemanager.local",
        "role": "admin",
        "desactive_at": None,
        "password_set_at": datetime(2020, 1, 1, tzinfo=timezone.utc),
    }
    with (
        patch("app.routers.auth_routers.get_user_by_email", return_value=user),
        patch("app.routers.auth_routers.verify_password", return_value=True),
        patch("app.routers.auth_routers.get_password_hash_by_id", return_value="hash"),
        patch("app.routers.auth_routers.create_reset_token") as create_reset_token,
    ):
        response = client.post(
            "/api/auth/login",
            data={"username": user["email"], "password": "Admin1234"},
        )

    assert response.status_code == 200
    assert response.json()["token_type"] == "bearer"
    assert isinstance(response.json()["access_token"], str)
    create_reset_token.assert_not_called()


def test_admin_session_stays_open_with_an_old_password():
    user = {
        "id_user": 16,
        "first_name": "Admin",
        "last_name": "Système",
        "email": "admin@timemanager.local",
        "role": "admin",
        "desactive_at": None,
        "password_set_at": datetime(2020, 1, 1, tzinfo=timezone.utc),
    }
    token = create_access_token({"sub": "16"})
    with patch("app.dependencies.get_user_by_id", return_value=user):
        response = client.get("/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
    assert response.json()["role"] == "admin"
