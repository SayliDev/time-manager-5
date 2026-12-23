from pydantic import BaseModel, Field


class Team(BaseModel):
    id_team: int
    name: str
    description: str | None
    manager_ids: list[int] = Field(default_factory=list)
    id_departement: int
    department_name: str | None = None
    member_ids: list[int]
    avg_weekly_hours: float
    attendance_rate: float


class TeamInput(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    description: str | None = None
    manager_ids: list[int] = Field(default_factory=list)
    member_ids: list[int] = Field(default_factory=list)
    department_id: int
