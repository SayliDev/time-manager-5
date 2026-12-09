"""Vue combinée du télétravail et des congés du compte connecté."""

from app.services.holiday_service import list_days as list_holidays
from app.services.home_office_service import list_days as list_home_office


def overview(user_id: int, year: int) -> dict:
    """Quotas du contrat et jours déjà posés sur l'année, avec une semaine de marge."""
    home = list_home_office(user_id, year)
    holiday = list_holidays(user_id, year)
    return {
        "has_contract": home["has_contract"],
        "home_office": home["home_office"],
        "day_week": home["day_week"],
        "holiday_by_year": holiday["holiday_by_year"],
        "home_office_days": home["days"],
        "holiday_days": holiday["days"],
    }
