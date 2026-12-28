"""Planification des congés du compte connecté."""

from datetime import date, datetime, timezone

from fastapi import HTTPException

from app.db.database_conn import get_connection
from app.repositories.holiday_repository import (
    active_contract,
    add_day,
    delete_by_id,
    get_by_id,
    mark_validated,
    periods_between,
    remove_day,
    requests_between,
)
from app.repositories.home_office_repository import (
    periods_between as home_periods_between,
)
from app.services.absence_rules import (
    DEFAULT_HOLIDAY_BY_YEAR,
    annotated_days,
    booking_rejection,
    dates_covered,
    planning_window,
    year_bounds,
)
from app.services.managed_scope import assert_can_validate, managed_user_ids
from app.services.time_service import PARIS


def _quotas(contract) -> dict:
    """Quota de congés exposé. Sans contrat, aucun jour ne peut être ajouté."""
    if not contract:
        return {"has_contract": False, "holiday_by_year": 0}
    holiday_by_year = contract.get("holiday_by_year")
    return {
        "has_contract": True,
        "holiday_by_year": int(holiday_by_year or DEFAULT_HOLIDAY_BY_YEAR),
    }


def _today() -> date:
    return datetime.now(timezone.utc).astimezone(PARIS).date()


def list_days(user_id: int, year: int) -> dict:
    """Quota du contrat et jours de congé déjà posés sur l'année."""
    window_start, window_end, anchor = planning_window(year, _today())
    with get_connection() as conn:
        contract = active_contract(conn, user_id, anchor)
        rows = periods_between(conn, user_id, window_start, window_end)
    return {
        **_quotas(contract),
        "days": annotated_days(rows, window_start, window_end),
    }


def book(user_id: int, day: date) -> dict:
    """Pose un jour de congé si le quota de l'année le permet.

    Le verrou sur l'utilisateur empêche deux ajouts simultanés de dépasser
    le quota. Un jour déjà couvert n'est pas dupliqué.
    """
    with get_connection() as conn:
        conn.execute(
            "SELECT id_user FROM users WHERE id_user=%s FOR UPDATE",
            (user_id,),
        )
        contract = active_contract(conn, user_id, day)
        start, end = year_bounds(day)
        home_rows = home_periods_between(conn, user_id, day, day)
        holiday_rows = periods_between(conn, user_id, start, end)
        reason = booking_rejection(
            day, "holiday", contract, home_rows, holiday_rows, _today()
        )
        if reason:
            raise HTTPException(422, reason)
        if day not in dates_covered(holiday_rows, day, day):
            add_day(conn, user_id, day)
    return {"date": day}


def cancel(user_id: int, day: date) -> None:
    """Retire un jour de congé."""
    if day < _today():
        raise HTTPException(422, "Les dates passées ne peuvent pas être modifiées.")
    with get_connection() as conn:
        conn.execute(
            "SELECT id_user FROM users WHERE id_user=%s FOR UPDATE",
            (user_id,),
        )
        remove_day(conn, user_id, day)


def list_requests(manager: dict, year: int) -> list[dict]:
    """Périodes de congés de l'équipe sur l'année, en attente d'abord."""
    user_ids = managed_user_ids(manager, _today())
    start, end = year_bounds(date(year, 1, 1))
    with get_connection() as conn:
        rows = requests_between(conn, user_ids, start, end)
    return rows


def reject(manager: dict, record_id: int) -> None:
    """Refuse (supprime) une période de congés en attente."""
    with get_connection() as conn:
        row = get_by_id(conn, record_id)
        if row is None:
            raise HTTPException(404, "Période de congés introuvable.")
        assert_can_validate(manager, row["id_user"], row["start_date"])
        if row["validated_by"] is not None:
            raise HTTPException(409, "Impossible de refuser une demande déjà validée.")
        delete_by_id(conn, record_id)


def validate(manager: dict, record_id: int) -> dict:
    """Valide une période continue. Une validation déjà posée est conservée."""
    with get_connection() as conn:
        row = get_by_id(conn, record_id)
        if row is None:
            raise HTTPException(404, "Période de congés introuvable.")
        assert_can_validate(manager, row["id_user"], row["start_date"])
        if row["validated_by"] is None:
            mark_validated(
                conn,
                record_id,
                manager["id_user"],
                datetime.now(timezone.utc),
            )
            row = get_by_id(conn, record_id)
    return row
