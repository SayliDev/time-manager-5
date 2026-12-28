from datetime import date

from fastapi import APIRouter, Depends, Query, Response

from app.db.schemas.holiday_schema import (
    HolidayDayIn,
    HolidayDayOut,
    HolidayPlan,
    HolidayRequest,
)
from app.dependencies import get_current_user, require_management
from app.services.holiday_service import book, cancel, list_days, list_requests, reject, validate

router = APIRouter(prefix="/api/me", tags=["Holidays"])
manager_router = APIRouter(prefix="/api", tags=["Holidays"])


@router.get("/holidays", response_model=HolidayPlan)
def read_holidays(
    year: int = Query(..., ge=2000, le=2100),
    user: dict = Depends(get_current_user),
):
    """Jours de congé du compte et quota annuel du contrat."""
    return list_days(user["id_user"], year)


@router.post("/holidays", status_code=201, response_model=HolidayDayOut)
def create_holiday(
    payload: HolidayDayIn,
    user: dict = Depends(get_current_user),
):
    """Pose un jour de congé s'il reste du quota sur l'année."""
    return book(user["id_user"], payload.date)


@router.delete("/holidays/{day}", status_code=204)
def delete_holiday(day: date, user: dict = Depends(get_current_user)):
    """Retire un jour de congé. Une période plus large est découpée."""
    cancel(user["id_user"], day)
    return Response(status_code=204)


@manager_router.get("/holidays/requests", response_model=list[HolidayRequest])
def read_holiday_requests(
    year: int = Query(..., ge=2000, le=2100),
    user: dict = Depends(require_management),
):
    """Périodes continues de congés de l'équipe."""
    return list_requests(user, year)


@manager_router.post(
    "/holidays/{id_holiday}/validate",
    response_model=HolidayRequest,
)
def validate_holiday(
    id_holiday: int,
    user: dict = Depends(require_management),
):
    """Valide une période continue de congés pour un membre de l'équipe."""
    return validate(user, id_holiday)


@manager_router.delete(
    "/holidays/{id_holiday}/reject",
    status_code=204,
)
def reject_holiday(
    id_holiday: int,
    user: dict = Depends(require_management),
):
    """Refuse une période de congés en attente."""
    reject(user, id_holiday)
    return Response(status_code=204)
