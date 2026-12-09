"""Réglages d'application, une seule ligne."""

from app.db.database_conn import get_connection

DEFAULT_PASSWORD_RENEWAL_MONTHS = 6


def get_password_renewal_months() -> int:
    with get_connection() as connection:
        row = connection.execute(
            "SELECT password_renewal_months FROM app_setting WHERE id = 1"
        ).fetchone()
    if row is None:
        return DEFAULT_PASSWORD_RENEWAL_MONTHS
    return row["password_renewal_months"]


def set_password_renewal_months(months: int) -> int:
    with get_connection() as connection:
        row = connection.execute(
            """
            INSERT INTO app_setting (id, password_renewal_months)
            VALUES (1, %s)
            ON CONFLICT (id) DO UPDATE
            SET password_renewal_months = EXCLUDED.password_renewal_months
            RETURNING password_renewal_months
            """,
            (months,),
        ).fetchone()
    return row["password_renewal_months"]
