"""Routes for departments."""

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.dependencies import get_current_user
from app.repositories import departement as departement_repository

router = APIRouter(prefix="/api", tags=["Departments"])


class Department(BaseModel):
    id_departement: int
    name: str | None


class DepartmentInput(BaseModel):
    name: str = Field(min_length=1, max_length=50)


def require_admin(user: dict) -> None:
    if user["role"] != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Seuls les administrateurs peuvent gérer les départements.",
        )


@router.get("/departments", response_model=list[Department])
def departments(user: dict = Depends(get_current_user)):
    """List departments available when creating a team."""
    del user
    return departement_repository.get_all()


@router.post(
    "/departments",
    response_model=Department,
    status_code=status.HTTP_201_CREATED,
)
def create_department(
    payload: DepartmentInput,
    user: dict = Depends(get_current_user),
):
    """Create a department. Administrators only."""
    require_admin(user)
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=422, detail="Le nom du département est obligatoire.")
    return departement_repository.create(name)


@router.put("/departments/{department_id}", response_model=Department)
def update_department(
    department_id: int,
    payload: DepartmentInput,
    user: dict = Depends(get_current_user),
):
    """Rename a department. Administrators only."""
    require_admin(user)
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=422, detail="Le nom du département est obligatoire.")
    department = departement_repository.update(department_id, name=name)
    if department is None:
        raise HTTPException(status_code=404, detail="Département introuvable.")
    return department


@router.delete(
    "/departments/{department_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_department(
    department_id: int,
    user: dict = Depends(get_current_user),
):
    """Delete an unused department. Administrators only."""
    require_admin(user)
    try:
        deleted = departement_repository.delete(department_id)
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    if not deleted:
        raise HTTPException(status_code=404, detail="Département introuvable.")
    return None
