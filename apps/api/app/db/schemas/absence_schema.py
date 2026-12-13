from datetime import date
from typing import Literal

from pydantic import BaseModel


class AbsenceDayStatus(BaseModel):
    date: date
    validated: bool


class AbsenceOverview(BaseModel):
    has_contract: bool
    home_office: Literal["Y", "N"]
    day_week: int
    holiday_by_year: int
    home_office_days: list[AbsenceDayStatus]
    holiday_days: list[AbsenceDayStatus]


class AbsenceDayIn(BaseModel):
    date: date


class AbsenceDayOut(BaseModel):
    date: date
