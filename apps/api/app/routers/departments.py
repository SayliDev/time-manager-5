"""Routes for departments."""

from fastapi import APIRouter, Depends

from app.dependencies import get_current_user
from app.repositories import departement as departement_repository

router = APIRouter(prefix="/api", tags=["Departments"])


@router.get("/departments")
def departments(user: dict = Depends(get_current_user)):
    """List departments available when creating a team."""
    del user
    return departement_repository.get_all()
