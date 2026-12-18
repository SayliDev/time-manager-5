"""Réglages réservés à l'administrateur."""

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.dependencies import ADMIN, get_current_user, require_roles
from app.repositories.settings_repository import (
    get_password_renewal_months,
    set_password_renewal_months,
)

router = APIRouter(prefix="/api/settings", tags=["Settings"])
require_admin = require_roles(ADMIN)


class PasswordRenewal(BaseModel):
    months: int = Field(ge=1, le=60)


@router.get("/password-renewal", response_model=PasswordRenewal)
def read_password_renewal(_user: dict = Depends(get_current_user)):
    """Lu par chaque compte pour afficher son décompte."""
    return {"months": get_password_renewal_months()}


@router.put("/password-renewal", response_model=PasswordRenewal)
def update_password_renewal(
    body: PasswordRenewal,
    _user: dict = Depends(require_admin),
):
    return {"months": set_password_renewal_months(body.months)}
