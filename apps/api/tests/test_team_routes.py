from fastapi.testclient import TestClient

from app.dependencies import get_current_user, require_management
from app.main import app
from app.services import team_service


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
PAYLOAD = {
    "name": "Support",
    "description": None,
    "manager_ids": [2],
    "member_ids": [3],
    "department_id": 1,
}


def test_team_routes_require_authentication():
    with TestClient(app) as client:
        assert client.get("/api/teams").status_code == 401
        assert client.post("/api/teams", json=PAYLOAD).status_code == 401
        assert client.put("/api/teams/9", json=PAYLOAD).status_code == 401
        assert client.delete("/api/teams/9").status_code == 401


def test_list_teams_delegates_to_service(monkeypatch):
    monkeypatch.setattr(team_service, "list_teams", lambda user: [TEAM])
    app.dependency_overrides[get_current_user] = lambda: USER
    try:
        with TestClient(app) as client:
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
        with TestClient(app) as client:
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
