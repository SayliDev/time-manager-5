"""HTTP routes for teams."""

from fastapi import APIRouter, Depends, status

from app.db.schemas.teams_schema import Team, TeamInput
from app.dependencies import get_current_user, require_management
from app.services import team_service

router = APIRouter(prefix="/api", tags=["Teams"])


@router.get("/teams", response_model=list[Team])
def get_teams(user: dict = Depends(get_current_user)):
    return team_service.list_teams(user)


@router.post("/teams", response_model=Team, status_code=status.HTTP_201_CREATED)
def create_team(
    payload: TeamInput,
    user: dict = Depends(require_management),
):
    return team_service.create_team(payload, user)


@router.put("/teams/{team_id}", response_model=Team)
def update_team(
    team_id: int,
    payload: TeamInput,
    user: dict = Depends(require_management),
):
    return team_service.update_team(team_id, payload, user)


@router.delete("/teams/{team_id}", status_code=status.HTTP_204_NO_CONTENT)
def archive_team(
    team_id: int,
    user: dict = Depends(require_management),
):
    team_service.archive_team(team_id, user)
