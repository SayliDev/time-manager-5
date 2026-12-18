"""Âge du mot de passe par rapport au délai réglé dans Paramètres."""

from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from app.repositories.settings_repository import get_password_renewal_months

PARIS = ZoneInfo("Europe/Paris")


def _paris_date(moment: datetime) -> date:
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=timezone.utc)
    return moment.astimezone(PARIS).date()


def _add_months(day: date, months: int) -> date:
    month_index = day.month - 1 + months
    year = day.year + month_index // 12
    month = month_index % 12 + 1
    if month == 12:
        following = date(year + 1, 1, 1)
    else:
        following = date(year, month + 1, 1)
    last_day = (following - timedelta(days=1)).day
    return date(year, month, min(day.day, last_day))


def is_password_expired(
    password_set_at: datetime | None,
    months: int | None = None,
    now: datetime | None = None,
    role: str | None = None,
) -> bool:
    """Vrai le lendemain de la date de changement plus le délai, en jours de Paris.

    Une date absente n'est pas un mot de passe trop ancien.
    Le rôle admin n'est jamais concerné.
    """
    if role == "admin" or password_set_at is None:
        return False
    if months is None:
        months = get_password_renewal_months()
    today = _paris_date(now or datetime.now(timezone.utc))
    due = _add_months(_paris_date(password_set_at), months)
    return today > due
