"""HTTP coverage for team list, update and archive by role."""

from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.dependencies import get_current_user, require_management
from app.main import app
from app.services import team_service
from core.security import create_access_token

client = TestClient(app)

TEAM = {
    "id_team": 9,
    "name": "Support",
    "description": None,
    "manager_ids": [2],
    "id_departement": 1,
    "department_name": "Operations",
    "member_ids": [3],
    "avg_weekly_hours": 35.0,
    "attendance_rate": 100.0,
}
USER = {"id_user": 2, "role": "manager"}
ADMIN = {"id_user": 1, "role": "admin", "desactive_at": None}
MANAGER = {"id_user": 2, "role": "manager", "desactive_at": None}
EMPLOYEE = {"id_user": 3, "role": "employe", "desactive_at": None}
PAYLOAD = {
    "name": "Support",
    "description": None,
    "manager_ids": [2],
    "member_ids": [3],
    "department_id": 1,
}
USERS = {1: ADMIN, 2: MANAGER, 3: EMPLOYEE}


def auth(user_id: int) -> dict[str, str]:
    token = create_access_token({"sub": str(user_id)})
    return {"Authorization": f"Bearer {token}"}


def lookup(*, user_id):
    return USERS.get(user_id)


@pytest.fixture
def authenticated_users():
    with patch("app.dependencies.get_user_by_id", side_effect=lookup):
        yield


def test_team_routes_require_authentication():
    assert client.get("/api/teams").status_code == 401
    assert client.post("/api/teams", json=PAYLOAD).status_code == 401
    assert client.put("/api/teams/9", json=PAYLOAD).status_code == 401
    assert client.delete("/api/teams/9").status_code == 401


def test_list_teams_delegates_to_service(monkeypatch):
    monkeypatch.setattr(team_service, "list_teams", lambda user: [TEAM])
    app.dependency_overrides[get_current_user] = lambda: USER
    try:
        response = client.get("/api/teams")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json() == [TEAM]


def test_create_update_and_archive_routes_delegate_to_service(monkeypatch):
    calls = []
    monkeypatch.setattr(
        team_service,
        "create_team",
        lambda payload, user: calls.append(("create", payload.name, user)) or TEAM,
    )
    monkeypatch.setattr(
        team_service,
        "update_team",
        lambda team_id, payload, user: calls.append(("update", team_id, payload.name, user)) or TEAM,
    )
    monkeypatch.setattr(
        team_service,
        "archive_team",
        lambda team_id, user: calls.append(("archive", team_id, user)),
    )
    app.dependency_overrides[require_management] = lambda: USER
    try:
        created = client.post("/api/teams", json=PAYLOAD)
        updated = client.put("/api/teams/9", json=PAYLOAD)
        archived = client.delete("/api/teams/9")
    finally:
        app.dependency_overrides.clear()

    assert created.status_code == 201
    assert created.json() == TEAM
    assert updated.status_code == 200
    assert updated.json() == TEAM
    assert archived.status_code == 204
    assert calls == [
        ("create", "Support", USER),
        ("update", 9, "Support", USER),
        ("archive", 9, USER),
    ]


@pytest.mark.parametrize("user_id", [1, 2], ids=["admin", "manager"])
def test_admin_and_manager_can_update_a_team(authenticated_users, user_id):
    with patch("app.routers.teams.team_service.update_team", return_value=TEAM) as update:
        response = client.put("/api/teams/9", json=PAYLOAD, headers=auth(user_id))

    assert response.status_code == 200
    assert response.json() == TEAM
    update.assert_called_once()
    assert update.call_args.args[0] == 9
    assert update.call_args.args[2]["id_user"] == user_id
    assert update.call_args.args[2]["role"] == USERS[user_id]["role"]


@pytest.mark.parametrize("user_id", [1, 2], ids=["admin", "manager"])
def test_admin_and_manager_can_archive_a_team(authenticated_users, user_id):
    with patch("app.routers.teams.team_service.archive_team") as archive:
        response = client.delete("/api/teams/9", headers=auth(user_id))

    assert response.status_code == 204
    archive.assert_called_once()
    assert archive.call_args.args[0] == 9
    assert archive.call_args.args[1]["id_user"] == user_id
    assert archive.call_args.args[1]["role"] == USERS[user_id]["role"]


def test_employee_cannot_update_or_archive_a_team(authenticated_users):
    with patch("app.routers.teams.team_service.update_team") as update, patch(
        "app.routers.teams.team_service.archive_team"
    ) as archive:
        updated = client.put("/api/teams/9", json=PAYLOAD, headers=auth(3))
        archived = client.delete("/api/teams/9", headers=auth(3))

    assert updated.status_code == 403
    assert archived.status_code == 403
    update.assert_not_called()
    archive.assert_not_called()


def test_employee_can_list_teams(authenticated_users):
    with patch("app.routers.teams.team_service.list_teams", return_value=[TEAM]) as listed:
        response = client.get("/api/teams", headers=auth(3))

    assert response.status_code == 200
    assert response.json() == [TEAM]
    listed.assert_called_once()
    assert listed.call_args.args[0]["role"] == "employe"
