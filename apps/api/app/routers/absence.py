from fastapi import APIRouter, Depends, Query

from app.db.schemas.absence_schema import AbsenceOverview
from app.dependencies import get_current_user
from app.services.absence_service import overview

router = APIRouter(prefix="/api/me", tags=["Absences"])


@router.get("/absences", response_model=AbsenceOverview)
def read_absences(
    year: int = Query(..., ge=2000, le=2100),
    user: dict = Depends(get_current_user),
):
    """Périodes de télétravail et de congés du compte, avec les quotas du contrat."""
    return overview(user["id_user"], year)
