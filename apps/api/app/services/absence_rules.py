"""Quota rules for planned home office and holidays.

Weekdays only count. A week starts on Monday. Holiday quota is per calendar year.
"""

from datetime import date, timedelta

DEFAULT_HOLIDAY_BY_YEAR = 35


def days_label(count: int) -> str:
    """Libellé français singulier ou pluriel."""
    return f"{count} jour" if count == 1 else f"{count} jours"


def week_bounds(day: date) -> tuple[date, date]:
    """Lundi et dimanche de la semaine ISO qui contient le jour."""
    monday = day - timedelta(days=day.weekday())
    return monday, monday + timedelta(days=6)


def year_bounds(day: date) -> tuple[date, date]:
    """Premier et dernier jour de l'année civile."""
    return date(day.year, 1, 1), date(day.year, 12, 31)


def planning_window(year: int, today: date) -> tuple[date, date, date]:
    """Début, fin (année ± 7 jours) et jour dont le contrat fournit les quotas.

    La marge couvre les semaines qui chevauchent janvier et décembre.
    """
    if today.year == year:
        anchor = today
    elif today < date(year, 1, 1):
        anchor = date(year, 1, 1)
    else:
        anchor = date(year, 12, 31)
    start = date(year, 1, 1) - timedelta(days=7)
    end = date(year, 12, 31) + timedelta(days=7)
    return start, end, anchor


def annotated_days(rows, start: date, end: date) -> list[dict]:
    """Jours ouvrés couverts, avec le statut de validation de leur période.

    Un jour est validé seulement si la ligne qui le couvre a un validated_by.
    """
    found: dict[date, bool] = {}
    for row in rows:
        validated = row.get("validated_by") is not None
        cursor = max(row["start_date"], start)
        last = min(row["end_date"], end)
        while cursor <= last:
            if cursor.weekday() < 5:
                found[cursor] = validated
            cursor += timedelta(days=1)
    return [{"date": day, "validated": found[day]} for day in sorted(found)]


def merged_span(day: date, rows) -> tuple[date, date]:
    """Étend le jour aux périodes qui le touchent ou qui lui sont adjacentes.

    Deux jours séparés par un trou, même un week-end, restent deux périodes.
    """
    start = end = day
    for row in rows:
        if row["end_date"] < day - timedelta(days=1):
            continue
        if row["start_date"] > day + timedelta(days=1):
            continue
        start = min(start, row["start_date"])
        end = max(end, row["end_date"])
    return start, end


def dates_covered(rows, start: date, end: date) -> set[date]:
    """Jours inclus dans les périodes, bornés par start et end."""
    covered: set[date] = set()
    for row in rows:
        cursor = max(row["start_date"], start)
        last = min(row["end_date"], end)
        while cursor <= last:
            covered.add(cursor)
            cursor += timedelta(days=1)
    return covered


def remaining_ranges(start: date, end: date, day: date) -> list[tuple[date, date]]:
    """Période privée du jour retiré. Vide si la période ne couvrait que ce jour."""
    ranges = []
    if start < day:
        ranges.append((start, day - timedelta(days=1)))
    if end > day:
        ranges.append((day + timedelta(days=1), end))
    return ranges


def booking_rejection(day, kind, contract, home_rows, holiday_rows, today=None) -> str | None:
    """Motif de refus d'un jour, ou None s'il peut être enregistré.

    Un jour déjà posé sur le même calendrier est accepté sans doublon.
    kind vaut "home" ou "holiday".
    """
    if today is not None and day < today:
        return "Les dates passées ne peuvent pas être posées."
    if day.weekday() >= 5:
        return "Les week-ends ne peuvent pas être posés."
    if not contract:
        return "Aucun contrat actif à cette date."

    if kind == "home":
        if day in dates_covered(holiday_rows, day, day):
            return "Ce jour est déjà un congé."
        if day in _weekdays(home_rows, *week_bounds(day)):
            return None
        quota = int(contract.get("day_week") or 0)
        if str(contract.get("home_office") or "N").strip().upper() != "Y" or quota <= 0:
            return "Votre contrat ne prévoit pas de télétravail."
        used = _weekdays(home_rows, *week_bounds(day))
        if len(used) >= quota:
            return (
                "Quota de télétravail atteint pour cette semaine "
                f"({days_label(quota)})."
            )
        return None

    if day in dates_covered(home_rows, day, day):
        return "Ce jour est déjà en télétravail."
    if day in _weekdays(holiday_rows, *year_bounds(day)):
        return None
    quota = int(contract.get("holiday_by_year") or DEFAULT_HOLIDAY_BY_YEAR)
    if quota <= 0:
        return "Votre contrat ne prévoit pas de congés."
    used = _weekdays(holiday_rows, *year_bounds(day))
    if len(used) >= quota:
        return f"Quota de congés atteint pour {day.year} ({days_label(quota)})."
    return None


def _weekdays(rows, start: date, end: date) -> set[date]:
    return {day for day in dates_covered(rows, start, end) if day.weekday() < 5}
