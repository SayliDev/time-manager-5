from datetime import date, datetime

from pydantic import BaseModel

from app.db.schemas.absence_schema import AbsenceDayStatus


class HolidayPlan(BaseModel):
    has_contract: bool
    holiday_by_year: int
    days: list[AbsenceDayStatus]


class HolidayDayIn(BaseModel):
    date: date


class HolidayDayOut(BaseModel):
    date: date


class HolidayRequest(BaseModel):
    id_holiday: int
    id_user: int
    first_name: str
    last_name: str
    start_date: date
    end_date: date
    validated_by: int | None
    validate_date: datetime | None
