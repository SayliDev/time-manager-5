from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from psycopg.errors import ForeignKeyViolation, UniqueViolation
from app.db.schemas.teams_schema import Team
from app.dependencies import get_current_user
from app.repositories.time_repository import load_scope
from app.services.timekeeping_service import presence
from app.services.time_service import PARIS
from app.repositories.team import (
    TeamAllocationConflict,
    archive,
    create_with_members,
    extra_managers_by_team,
    get_by_id,
    require_manager_roles,
    update_with_members,
)
from app.repositories import departement as departement_repository

router = APIRouter(prefix="/api", tags=["Teams"])


class TeamCreate(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    description: str | None = None
    id_manager: int = Field(gt=0)
    manager_ids: list[int] = Field(default_factory=list)
    id_departement: int = Field(gt=0)
    member_ids: list[int] = Field(default_factory=list)


class TeamUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    description: str | None = None
    id_departement: int = Field(gt=0)
    member_ids: list[int] = Field(default_factory=list)


@router.post(
    "/teams",
    response_model=Team,
    status_code=status.HTTP_201_CREATED,
    summary="Créer une équipe",
    description="Création réservée aux managers et aux administrateurs.",
)
def create_team(payload: TeamCreate, user: dict = Depends(get_current_user)):
    """Create a team and its active member allocations."""
    if user["role"] not in {"manager", "admin"}:
        raise HTTPException(
            status_code=403,
            detail="Seuls les managers et les administrateurs peuvent créer une équipe.",
        )
    if not payload.name.strip():
        raise HTTPException(status_code=422, detail="Le nom de l’équipe est obligatoire.")
    if user["role"] == "manager":
        if payload.id_manager != user["id_user"]:
            raise HTTPException(status_code=403, detail="Un manager ne peut créer que ses propres équipes.")
        if any(manager_id != user["id_user"] for manager_id in payload.manager_ids):
            raise HTTPException(
                status_code=403,
                detail="Un manager ne peut créer une équipe qu’avec lui-même comme manager.",
            )
    all_manager_ids = {payload.id_manager, *payload.manager_ids}
    if all_manager_ids.intersection(payload.member_ids):
        raise HTTPException(
            status_code=422,
            detail="Un manager de l’équipe ne peut pas être ajouté comme membre.",
        )
    extra_manager_ids = [
        manager_id
        for manager_id in dict.fromkeys(payload.manager_ids)
        if manager_id != payload.id_manager
    ]
    try:
        require_manager_roles([payload.id_manager, *extra_manager_ids])
        team = create_with_members(
            name=payload.name.strip(),
            description=payload.description,
            id_user=payload.id_manager,
            id_departement=payload.id_departement,
            member_ids=payload.member_ids,
            effective_date=datetime.now(timezone.utc).astimezone(PARIS).date(),
            extra_manager_ids=extra_manager_ids,
        )
    except TeamAllocationConflict as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except UniqueViolation as error:
        raise HTTPException(
            status_code=409,
            detail="Ce nom d’équipe existe déjà. Choisissez un autre nom.",
        ) from error
    except ForeignKeyViolation as error:
        raise HTTPException(status_code=422, detail="Manager ou membre introuvable.") from error
    department = departement_repository.get_by_id(payload.id_departement)
    return {
        "id_team": team["id_team"],
        "name": team["name"],
        "description": team["description"],
        "id_manager": team["id_user"],
        "manager_ids": [team["id_user"], *extra_manager_ids],
        "member_ids": payload.member_ids,
        "department_name": None if department is None else department["name"],
        "avg_weekly_hours": 0,
        "attendance_rate": 0,
    }


@router.put(
    "/teams/{team_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Modifier une équipe",
    description="Met à jour les informations et les membres d’une équipe active.",
)
def update_team(
    team_id: int,
    payload: TeamUpdate,
    user: dict = Depends(get_current_user),
):
    """Update team details and close removed member allocations."""
    if user["role"] not in {"manager", "admin"}:
        raise HTTPException(
            status_code=403,
            detail="Seuls les managers et les administrateurs peuvent modifier une équipe.",
        )
    team = get_by_id(team_id)
    if team is None:
        raise HTTPException(status_code=404, detail="Équipe introuvable.")
    if team.get("archived_at") is not None:
        raise HTTPException(status_code=404, detail="Cette équipe est archivée.")
    co_managers = extra_managers_by_team([team_id]).get(team_id, [])
    if user["role"] != "admin" and (
        team["id_user"] != user["id_user"] and user["id_user"] not in co_managers
    ):
        raise HTTPException(status_code=403, detail="Vous ne pouvez pas modifier cette équipe.")
    if not payload.name.strip():
        raise HTTPException(status_code=422, detail="Le nom de l’équipe est obligatoire.")
    team_manager_ids = {team["id_user"], *co_managers}
    if team_manager_ids.intersection(payload.member_ids):
        raise HTTPException(
            status_code=422,
            detail="Un manager de l’équipe ne peut pas être ajouté comme membre.",
        )
    try:
        updated = update_with_members(
            team_id,
            name=payload.name.strip(),
            description=payload.description,
            id_departement=payload.id_departement,
            member_ids=payload.member_ids,
            effective_date=datetime.now(timezone.utc).astimezone(PARIS).date(),
        )
    except UniqueViolation as error:
        raise HTTPException(
            status_code=409,
            detail="Ce nom d’équipe existe déjà. Choisissez un autre nom.",
        ) from error
    except ForeignKeyViolation as error:
        raise HTTPException(status_code=422, detail="Département ou membre introuvable.") from error
    except TeamAllocationConflict as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    if updated is None:
        raise HTTPException(status_code=404, detail="Équipe introuvable.")
    return None


@router.delete(
    "/teams/{team_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Archiver une équipe",
    description=(
        "Clôt les affectations actives et conserve l’historique de l’équipe. "
        "Action réservée aux admins et aux managers de cette équipe."
    ),
)
def delete_team(team_id: int, user: dict = Depends(get_current_user)):
    """Archive a team and close its active member allocations."""
    team = get_by_id(team_id)
    if team is None:
        raise HTTPException(
            status_code=404,
            detail="L’équipe à archiver est introuvable. Vérifiez la liste des équipes et réessayez.",
        )
    if user["role"] != "admin":
        if user["role"] != "manager":
            raise HTTPException(
                status_code=403,
                detail="Seuls les managers et les administrateurs peuvent archiver une équipe.",
            )
        co_managers = extra_managers_by_team([team_id]).get(team_id, [])
        if team["id_user"] != user["id_user"] and user["id_user"] not in co_managers:
            raise HTTPException(status_code=403, detail="Vous ne pouvez pas archiver cette équipe.")
    if team.get("archived_at") is not None:
        raise HTTPException(status_code=404, detail="Cette équipe est déjà archivée.")
    archived = archive(team_id, datetime.now(timezone.utc).astimezone(PARIS).date())
    if not archived:
        raise HTTPException(status_code=404, detail="Équipe introuvable.")
    return None


@router.get(
    "/teams",
    response_model=list[Team],
    summary="Lister les équipes accessibles",
    description=(
        "Retourne les équipes accessibles à l’utilisateur avec leurs membres "
        "et leurs indicateurs actuels."
    ),
)
def teams(user: dict = Depends(get_current_user)):
    """Liste les équipes gérées et leurs indicateurs calculés sur les membres actifs.

    id_manager reste le responsable principal ; les responsables supplémentaires
    bénéficient du même périmètre de lecture via team_manager.
    """
    now = datetime.now(timezone.utc)
    data = load_scope(
        user,
        now.astimezone(PARIS).date(),
        include_member_teams=True,
    )
    department_names = {
        row["id_departement"]: row["name"]
        for row in departement_repository.get_all()
    }
    extra_managers = extra_managers_by_team(
        [team["id_team"] for team in data["teams"]]
    )
    statuses = {
        p["id_user"]: p for p in presence(data, now.astimezone(PARIS).date(), now)
    }
    result = []
    for t in data["teams"]:
        members = [u for u in data["users"] if u["id_team"] == t["id_team"]]
        manager_ids = [t["id_user"]]
        manager_ids.extend(
            manager_id
            for manager_id in extra_managers.get(t["id_team"], [])
            if manager_id not in manager_ids
        )
        result.append(
            {
                "id_team": t["id_team"],
                "name": t["name"],
                "description": t["description"],
                "id_manager": t["id_user"],
                "manager_ids": manager_ids,
                "member_ids": [u["id_user"] for u in members],
                "department_name": department_names.get(t["id_departement"]),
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
