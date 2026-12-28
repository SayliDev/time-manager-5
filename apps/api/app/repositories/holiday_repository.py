"""Lectures et écritures des périodes de congés."""

from datetime import date, timedelta

from app.services.absence_rules import merged_span, remaining_ranges


def active_contract(conn, user_id: int, day: date):
    """Contrat couvrant le jour, le plus récent en cas de chevauchement."""
    return conn.execute(
        """
        SELECT home_office, day_week, holiday_by_year
        FROM contract
        WHERE id_user = %s
          AND start_date <= %s
          AND (end_date IS NULL OR end_date >= %s)
        ORDER BY start_date DESC, id_contract DESC
        LIMIT 1
        """,
        (user_id, day, day),
    ).fetchone()


def periods_between(conn, user_id: int, start: date, end: date):
    """Périodes de congés qui intersectent l'intervalle inclusif."""
    return conn.execute(
        """
        SELECT id_holiday, start_date, end_date, validated_by, validate_date
        FROM holiday
        WHERE id_user = %s AND end_date >= %s AND start_date <= %s
        ORDER BY start_date
        """,
        (user_id, start, end),
    ).fetchall()


def insert_period(conn, user_id: int, start: date, end: date,
                   validated_by=None, validate_date=None):
    """Insère une période de congés, validée si les colonnes sont fournies."""
    conn.execute(
        """
        INSERT INTO holiday (id_user, start_date, end_date, validated_by, validate_date)
        VALUES (%s, %s, %s, %s, %s)
        """,
        (user_id, start, end, validated_by, validate_date),
    )


def add_day(conn, user_id: int, day: date):
    """Ajoute un jour et le fusionne aux périodes non validées adjacentes.

    Les périodes déjà validées ne sont pas touchées.
    Un jour déjà couvert ne modifie pas la validation existante.
    """
    rows = conn.execute(
        """
        SELECT id_holiday, start_date, end_date, validated_by
        FROM holiday
        WHERE id_user = %s AND end_date >= %s AND start_date <= %s
        FOR UPDATE
        """,
        (user_id, day - timedelta(days=1), day + timedelta(days=1)),
    ).fetchall()
    if any(row["start_date"] <= day <= row["end_date"] for row in rows):
        return
    mergeable = [r for r in rows if r["validated_by"] is None]
    start, end = merged_span(day, mergeable)
    for row in mergeable:
        conn.execute("DELETE FROM holiday WHERE id_holiday = %s", (row["id_holiday"],))
    insert_period(conn, user_id, start, end)


def remove_day(conn, user_id: int, day: date):
    """Retire un jour. Les morceaux restants conservent leur validation."""
    rows = conn.execute(
        """
        SELECT id_holiday AS id, start_date, end_date, validated_by, validate_date
        FROM holiday
        WHERE id_user = %s AND start_date <= %s AND end_date >= %s
        FOR UPDATE
        """,
        (user_id, day, day),
    ).fetchall()
    for row in rows:
        conn.execute("DELETE FROM holiday WHERE id_holiday = %s", (row["id"],))
        for start, end in remaining_ranges(row["start_date"], row["end_date"], day):
            insert_period(conn, user_id, start, end,
                          row["validated_by"], row["validate_date"])


def requests_between(conn, user_ids: list[int], start: date, end: date):
    """Périodes de congés des comptes donnés, en attente d'abord."""
    if not user_ids:
        return []
    return conn.execute(
        """
        SELECT h.id_holiday, h.id_user, u.first_name, u.last_name,
               h.start_date, h.end_date, h.validated_by, h.validate_date
        FROM holiday AS h
        JOIN users AS u ON u.id_user = h.id_user
        WHERE h.id_user = ANY(%s)
          AND h.end_date >= %s
          AND h.start_date <= %s
        ORDER BY (h.validated_by IS NULL) DESC, h.start_date, u.last_name
        """,
        (user_ids, start, end),
    ).fetchall()


def get_by_id(conn, record_id: int):
    """Retourne une période de congés, ou None."""
    return conn.execute(
        """
        SELECT h.id_holiday, h.id_user, u.first_name, u.last_name,
               h.start_date, h.end_date, h.validated_by, h.validate_date
        FROM holiday AS h
        JOIN users AS u ON u.id_user = h.id_user
        WHERE h.id_holiday = %s
        """,
        (record_id,),
    ).fetchone()


def delete_by_id(conn, record_id: int):
    """Supprime une période de congés par son identifiant."""
    conn.execute("DELETE FROM holiday WHERE id_holiday = %s", (record_id,))


def mark_validated(conn, record_id: int, manager_id: int, validated_at):
    """Enregistre le manager et la date de validation de cette période."""
    return conn.execute(
        """
        UPDATE holiday
        SET validated_by = %s, validate_date = %s
        WHERE id_holiday = %s
        RETURNING id_holiday
        """,
        (manager_id, validated_at, record_id),
    ).fetchone()
