from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel

from app.db.schemas.absence_schema import AbsenceDayStatus


class HomeOfficePlan(BaseModel):
    has_contract: bool
    home_office: Literal["Y", "N"]
    day_week: int
    days: list[AbsenceDayStatus]


class HomeOfficeDayIn(BaseModel):
    date: date


class HomeOfficeDayOut(BaseModel):
    date: date


class HomeOfficeRequest(BaseModel):
    id_leave: int
    id_user: int
    first_name: str
    last_name: str
    date: date
    validated_by: int | None
    validate_date: datetime | None
