from pydantic import BaseModel


class Team(BaseModel):
    id_team: int
    name: str
    description: str | None
    id_manager: int
    manager_ids: list[int] = []
    member_ids: list[int]
    department_name: str | None = None
    avg_weekly_hours: float
    attendance_rate: float
