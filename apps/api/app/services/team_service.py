"""Team use cases and access rules."""

from datetime import datetime, timezone

from fastapi import HTTPException
from psycopg.errors import UniqueViolation

from app.db.schemas.teams_schema import TeamInput
from app.repositories import departement as departement_repository
from app.repositories import team as team_repository
from app.repositories.time_repository import load_scope
from app.services.timekeeping_service import presence
from app.services.time_service import PARIS


def _team_rows(user: dict, team_id: int | None = None):
    now = datetime.now(timezone.utc)
    day = now.astimezone(PARIS).date()
    data = load_scope(user, day, team_id, include_member_teams=True)
    statuses = {p["id_user"]: p for p in presence(data, day, now)}
    ids = [team["id_team"] for team in data["teams"]]
    managers = team_repository.managers_by_team(ids)
    departments = {
        department["id_departement"]: department["name"]
        for department in departement_repository.get_all()
    }
    result = []
    for team in data["teams"]:
        members = [u for u in data["users"] if u["id_team"] == team["id_team"]]
        manager_ids = managers.get(team["id_team"], [])
        result.append(
            {
                "id_team": team["id_team"],
                "name": team["name"],
                "description": team["description"],
                "manager_ids": manager_ids,
                "id_departement": team["id_departement"],
                "department_name": departments.get(team["id_departement"]),
                "member_ids": [u["id_user"] for u in members],
                "avg_weekly_hours": round(
                    sum(statuses[u["id_user"]]["weekly_hours"] for u in members)
                    / (len(members) or 1),
                    2,
                ),
                "attendance_rate": round(
                    sum(
                        statuses[u["id_user"]]["presence"]
                        in {"present", "remote", "late"}
                        for u in members
                    )
                    / (len(members) or 1)
                    * 100,
                    2,
                ),
            }
        )
    return result


def list_teams(user: dict):
    return _team_rows(user)


def _require_team_access(user: dict, team_id: int) -> dict:
    if user["role"] == "admin":
        team = team_repository.get_by_id(team_id)
    else:
        team = next((t for t in _team_rows(user) if t["id_team"] == team_id), None)
    if team is None:
        raise HTTPException(status_code=404, detail="Équipe introuvable.")
    managers = team_repository.managers_by_team([team_id]).get(team_id, [])
    if user["role"] == "manager" and user["id_user"] not in managers:
        raise HTTPException(status_code=403, detail="Équipe non autorisée.")
    return team


def _validate_payload(user: dict, payload: TeamInput) -> None:
    manager_ids = list(dict.fromkeys(payload.manager_ids))
    if not manager_ids:
        raise HTTPException(status_code=422, detail="Choisissez au moins un manager.")
    try:
        team_repository.require_manager_roles(manager_ids)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if user["role"] == "manager" and manager_ids != [user["id_user"]]:
        raise HTTPException(
            status_code=403,
            detail="Un manager ne peut gérer que sa propre équipe.",
        )
    if not payload.name.strip():
        raise HTTPException(status_code=422, detail="Le nom de l’équipe est obligatoire.")
    if departement_repository.get_by_id(payload.department_id) is None:
        raise HTTPException(status_code=404, detail="Département introuvable.")


def create_team(payload: TeamInput, user: dict):
    _validate_payload(user, payload)
    try:
        team_repository.create_with_members(
            name=payload.name.strip(),
            description=payload.description,
            id_departement=payload.department_id,
            member_ids=payload.member_ids,
            effective_date=datetime.now(PARIS).date(),
            manager_ids=payload.manager_ids,
        )
    except (ValueError, team_repository.TeamAllocationConflict) as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    except UniqueViolation as error:
        raise HTTPException(status_code=409, detail="Une équipe porte déjà ce nom.") from error
    created = next(
        (row for row in _team_rows(user) if row["name"] == payload.name.strip()), None
    )
    if created is None:
        raise HTTPException(
            status_code=500,
            detail="Équipe créée, mais indisponible dans votre périmètre.",
        )
    return created


def update_team(team_id: int, payload: TeamInput, user: dict):
    _require_team_access(user, team_id)
    _validate_payload(user, payload)
    try:
        updated = team_repository.update_with_members(
            team_id,
            name=payload.name.strip(),
            description=payload.description,
            id_departement=payload.department_id,
            member_ids=payload.member_ids,
            manager_ids=payload.manager_ids,
            effective_date=datetime.now(PARIS).date(),
        )
    except (ValueError, team_repository.TeamAllocationConflict) as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    except UniqueViolation as error:
        raise HTTPException(status_code=409, detail="Une équipe porte déjà ce nom.") from error
    if updated is None:
        raise HTTPException(status_code=404, detail="Équipe introuvable.")
    row = next((item for item in _team_rows(user) if item["id_team"] == team_id), None)
    if row is None:
        raise HTTPException(status_code=403, detail="Équipe non autorisée.")
    return row


def archive_team(team_id: int, user: dict) -> None:
    _require_team_access(user, team_id)
    if not team_repository.archive(team_id, datetime.now(PARIS).date()):
        raise HTTPException(status_code=404, detail="Équipe introuvable.")
