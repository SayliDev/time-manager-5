from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from core.security import create_access_token

client = TestClient(app)


def auth(user_id: int) -> dict[str, str]:
    token = create_access_token({"sub": str(user_id)})
    return {"Authorization": f"Bearer {token}"}


def user(role: str) -> dict:
    return {
        "id_user": 1,
        "role": role,
        "desactive_at": None,
        "email": "admin@timemanager.local",
    }


def test_admin_reads_and_updates_the_renewal_period():
    with (
        patch("app.dependencies.get_user_by_id", return_value=user("admin")),
        patch("app.routers.settings.get_password_renewal_months", return_value=6),
        patch("app.routers.settings.set_password_renewal_months", return_value=3) as save,
    ):
        read = client.get("/api/settings/password-renewal", headers=auth(1))
        updated = client.put(
            "/api/settings/password-renewal",
            headers=auth(1),
            json={"months": 3},
        )

    assert read.status_code == 200
    assert read.json() == {"months": 6}
    assert updated.status_code == 200
    assert updated.json() == {"months": 3}
    save.assert_called_once_with(3)


def test_employee_can_read_the_renewal_period():
    with (
        patch("app.dependencies.get_user_by_id", return_value=user("employe")),
        patch("app.routers.settings.get_password_renewal_months", return_value=6),
    ):
        response = client.get("/api/settings/password-renewal", headers=auth(1))
    assert response.status_code == 200
    assert response.json() == {"months": 6}


def test_manager_cannot_change_the_renewal_period():
    with patch("app.dependencies.get_user_by_id", return_value=user("manager")):
        response = client.put(
            "/api/settings/password-renewal",
            headers=auth(1),
            json={"months": 3},
        )
    assert response.status_code == 403


def test_renewal_period_must_stay_between_1_and_60_months():
    with patch("app.dependencies.get_user_by_id", return_value=user("admin")):
        response = client.put(
            "/api/settings/password-renewal",
            headers=auth(1),
            json={"months": 0},
        )
    assert response.status_code == 422
