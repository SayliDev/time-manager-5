"""Unit tests for team access rules, update and archive."""

from unittest.mock import patch

import pytest
from fastapi import HTTPException
from psycopg.errors import UniqueViolation

from app.db.schemas.teams_schema import TeamInput
from app.repositories.team import TeamAllocationConflict
from app.services import team_service

ADMIN = {"id_user": 1, "role": "admin"}
MANAGER = {"id_user": 2, "role": "manager"}
OTHER_MANAGER = {"id_user": 4, "role": "manager"}
TEAM_ROW = {
    "id_team": 9,
    "name": "Support",
    "description": None,
    "id_departement": 1,
}
PAYLOAD = TeamInput(
    name="Support",
    description="Helpdesk",
    manager_ids=[2],
    member_ids=[3],
    department_id=1,
)
SCOPE = {
    "teams": [TEAM_ROW],
    "users": [{"id_user": 3, "id_team": 9}],
}
PRESENCE = [{"id_user": 3, "weekly_hours": 35.0, "presence": "present"}]
MAPPED = {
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


@pytest.fixture
def team_deps():
    with patch("app.services.team_service.load_scope", return_value=SCOPE) as load_scope, patch(
        "app.services.team_service.presence", return_value=PRESENCE
    ), patch(
        "app.services.team_service.team_repository.managers_by_team",
        return_value={9: [2]},
    ) as managers, patch(
        "app.services.team_service.departement_repository.get_all",
        return_value=[{"id_departement": 1, "name": "Operations"}],
    ), patch(
        "app.services.team_service.departement_repository.get_by_id",
        return_value={"id_departement": 1, "name": "Operations"},
    ) as department, patch(
        "app.services.team_service.team_repository.require_manager_roles"
    ) as require_roles, patch(
        "app.services.team_service.team_repository.get_by_id",
        return_value=TEAM_ROW,
    ) as get_by_id, patch(
        "app.services.team_service.team_repository.create_with_members"
    ) as create, patch(
        "app.services.team_service.team_repository.update_with_members",
        return_value=TEAM_ROW,
    ) as update, patch(
        "app.services.team_service.team_repository.archive",
        return_value=True,
    ) as archive:
        yield {
            "load_scope": load_scope,
            "managers": managers,
            "department": department,
            "require_roles": require_roles,
            "get_by_id": get_by_id,
            "create": create,
            "update": update,
            "archive": archive,
        }


def test_list_teams_maps_members_hours_and_attendance(team_deps):
    assert team_service.list_teams(MANAGER) == [MAPPED]
    team_deps["load_scope"].assert_called_once()


def test_list_teams_handles_a_team_without_members(team_deps):
    team_deps["load_scope"].return_value = {"teams": [TEAM_ROW], "users": []}
    rows = team_service.list_teams(ADMIN)
    assert rows[0]["member_ids"] == []
    assert rows[0]["avg_weekly_hours"] == 0
    assert rows[0]["attendance_rate"] == 0


def test_admin_can_update_any_team(team_deps):
    result = team_service.update_team(9, PAYLOAD, ADMIN)
    assert result == MAPPED
    team_deps["get_by_id"].assert_called_once_with(9)
    team_deps["update"].assert_called_once()


def test_manager_can_update_own_team(team_deps):
    result = team_service.update_team(9, PAYLOAD, MANAGER)
    assert result["id_team"] == 9
    team_deps["update"].assert_called_once()


def test_manager_cannot_update_a_team_they_do_not_manage(team_deps):
    with pytest.raises(HTTPException) as error:
        team_service.update_team(9, PAYLOAD, OTHER_MANAGER)
    assert error.value.status_code == 403
    team_deps["update"].assert_not_called()


def test_manager_cannot_update_a_team_outside_their_scope(team_deps):
    team_deps["load_scope"].return_value = {"teams": [], "users": []}
    with pytest.raises(HTTPException) as error:
        team_service.update_team(9, PAYLOAD, MANAGER)
    assert error.value.status_code == 404


def test_admin_update_missing_team_returns_404(team_deps):
    team_deps["get_by_id"].return_value = None
    with pytest.raises(HTTPException) as error:
        team_service.update_team(9, PAYLOAD, ADMIN)
    assert error.value.status_code == 404


def test_update_returns_404_when_repository_finds_nothing(team_deps):
    team_deps["update"].return_value = None
    with pytest.raises(HTTPException) as error:
        team_service.update_team(9, PAYLOAD, ADMIN)
    assert error.value.status_code == 404


def test_update_returns_403_when_updated_team_leaves_scope(team_deps):
    team_deps["load_scope"].side_effect = [
        SCOPE,
        {"teams": [], "users": []},
    ]
    with pytest.raises(HTTPException) as error:
        team_service.update_team(9, PAYLOAD, MANAGER)
    assert error.value.status_code == 403


def test_admin_can_archive_a_team(team_deps):
    team_service.archive_team(9, ADMIN)
    team_deps["archive"].assert_called_once()
    assert team_deps["archive"].call_args.args[0] == 9


def test_manager_can_archive_own_team(team_deps):
    team_service.archive_team(9, MANAGER)
    team_deps["archive"].assert_called_once()


def test_manager_cannot_archive_another_managers_team(team_deps):
    with pytest.raises(HTTPException) as error:
        team_service.archive_team(9, OTHER_MANAGER)
    assert error.value.status_code == 403
    team_deps["archive"].assert_not_called()


def test_archive_missing_team_returns_404(team_deps):
    team_deps["archive"].return_value = False
    with pytest.raises(HTTPException) as error:
        team_service.archive_team(9, ADMIN)
    assert error.value.status_code == 404


def test_create_team_returns_the_created_row(team_deps):
    created = team_service.create_team(PAYLOAD, MANAGER)
    assert created == MAPPED
    team_deps["create"].assert_called_once()


def test_create_team_conflict_is_409(team_deps):
    team_deps["create"].side_effect = TeamAllocationConflict("déjà affecté")
    with pytest.raises(HTTPException) as error:
        team_service.create_team(PAYLOAD, ADMIN)
    assert error.value.status_code == 409


def test_create_team_duplicate_name_is_409(team_deps):
    team_deps["create"].side_effect = UniqueViolation("duplicate")
    with pytest.raises(HTTPException) as error:
        team_service.create_team(PAYLOAD, ADMIN)
    assert error.value.status_code == 409
    assert error.value.detail == "Une équipe porte déjà ce nom."


def test_create_team_missing_from_scope_is_500(team_deps):
    team_deps["load_scope"].return_value = {"teams": [], "users": []}
    with pytest.raises(HTTPException) as error:
        team_service.create_team(PAYLOAD, ADMIN)
    assert error.value.status_code == 500


def test_update_conflict_and_duplicate_name_are_409(team_deps):
    team_deps["update"].side_effect = ValueError("membre invalide")
    with pytest.raises(HTTPException) as error:
        team_service.update_team(9, PAYLOAD, ADMIN)
    assert error.value.status_code == 409

    team_deps["update"].side_effect = UniqueViolation("duplicate")
    with pytest.raises(HTTPException) as error:
        team_service.update_team(9, PAYLOAD, ADMIN)
    assert error.value.status_code == 409


@pytest.mark.parametrize(
    "payload, status, detail",
    [
        (TeamInput(name="Support", manager_ids=[], member_ids=[], department_id=1), 422, "Choisissez au moins un manager."),
        (TeamInput(name="   ", manager_ids=[2], member_ids=[], department_id=1), 422, "Le nom de l’équipe est obligatoire."),
    ],
)
def test_payload_validation_errors(team_deps, payload, status, detail):
    with pytest.raises(HTTPException) as error:
        team_service.create_team(payload, ADMIN)
    assert error.value.status_code == status
    assert error.value.detail == detail


def test_unknown_department_is_404(team_deps):
    team_deps["department"].return_value = None
    with pytest.raises(HTTPException) as error:
        team_service.create_team(PAYLOAD, ADMIN)
    assert error.value.status_code == 404


def test_invalid_manager_role_is_422(team_deps):
    team_deps["require_roles"].side_effect = ValueError("Manager introuvable.")
    with pytest.raises(HTTPException) as error:
        team_service.create_team(PAYLOAD, ADMIN)
    assert error.value.status_code == 422


def test_manager_cannot_assign_another_manager(team_deps):
    payload = TeamInput(
        name="Support",
        manager_ids=[2, 4],
        member_ids=[3],
        department_id=1,
    )
    with pytest.raises(HTTPException) as error:
        team_service.create_team(payload, MANAGER)
    assert error.value.status_code == 403
