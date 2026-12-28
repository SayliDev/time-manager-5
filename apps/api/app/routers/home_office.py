from datetime import date

from fastapi import APIRouter, Depends, Query, Response

from app.db.schemas.home_office_schema import (
    HomeOfficeDayIn,
    HomeOfficeDayOut,
    HomeOfficePlan,
    HomeOfficeRequest,
)
from app.dependencies import get_current_user, require_management
from app.services.home_office_service import book, cancel, list_days, list_requests, reject, validate

router = APIRouter(prefix="/api/me", tags=["Home office"])
manager_router = APIRouter(prefix="/api", tags=["Home office"])


@router.get("/home-office", response_model=HomeOfficePlan)
def read_home_office(
    year: int = Query(..., ge=2000, le=2100),
    user: dict = Depends(get_current_user),
):
    """Jours de télétravail du compte et quota hebdomadaire du contrat."""
    return list_days(user["id_user"], year)


@router.post("/home-office", status_code=201, response_model=HomeOfficeDayOut)
def create_home_office(
    payload: HomeOfficeDayIn,
    user: dict = Depends(get_current_user),
):
    """Pose un jour de télétravail s'il reste du quota cette semaine."""
    return book(user["id_user"], payload.date)


@router.delete("/home-office/{day}", status_code=204)
def delete_home_office(day: date, user: dict = Depends(get_current_user)):
    """Retire un jour de télétravail. Une période plus large est découpée."""
    cancel(user["id_user"], day)
    return Response(status_code=204)


@manager_router.get("/home-office/requests", response_model=list[HomeOfficeRequest])
def read_home_office_requests(
    year: int = Query(..., ge=2000, le=2100),
    user: dict = Depends(require_management),
):
    """Jours de télétravail de l'équipe, chacun validé séparément."""
    return list_requests(user, year)


@manager_router.post(
    "/home-office/{id_leave}/validate",
    response_model=HomeOfficeRequest,
)
def validate_home_office(
    id_leave: int,
    user: dict = Depends(require_management),
):
    """Valide un jour de télétravail pour un membre de l'équipe."""
    return validate(user, id_leave)


@manager_router.delete(
    "/home-office/{id_leave}/reject",
    status_code=204,
)
def reject_home_office(
    id_leave: int,
    user: dict = Depends(require_management),
):
    """Refuse un jour de télétravail en attente."""
    reject(user, id_leave)
    return Response(status_code=204)
