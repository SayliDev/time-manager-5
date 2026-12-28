"""Lectures et écritures des jours de télétravail."""

from datetime import date, timedelta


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
    """Jours de télétravail qui intersectent l'intervalle inclusif."""
    return conn.execute(
        """
        SELECT id_leave, start_date, end_date, validated_by, validate_date
        FROM leave_home_office
        WHERE id_user = %s AND end_date >= %s AND start_date <= %s
        ORDER BY start_date
        """,
        (user_id, start, end),
    ).fetchall()


def insert_period(conn, user_id: int, start: date, end: date,
                   validated_by=None, validate_date=None):
    """Insère un jour de télétravail, validé si les colonnes sont fournies."""
    conn.execute(
        """
        INSERT INTO leave_home_office (id_user, start_date, end_date,
                                       validated_by, validate_date)
        VALUES (%s, %s, %s, %s, %s)
        """,
        (user_id, start, end, validated_by, validate_date),
    )


def remove_day(conn, user_id: int, day: date):
    """Retire un jour. Les jours restants conservent leur validation."""
    rows = conn.execute(
        """
        SELECT id_leave AS id, start_date, end_date, validated_by, validate_date
        FROM leave_home_office
        WHERE id_user = %s AND start_date <= %s AND end_date >= %s
        FOR UPDATE
        """,
        (user_id, day, day),
    ).fetchall()
    for row in rows:
        conn.execute(
            "DELETE FROM leave_home_office WHERE id_leave = %s",
            (row["id"],),
        )
        cursor = row["start_date"]
        while cursor <= row["end_date"]:
            if cursor != day:
                insert_period(conn, user_id, cursor, cursor,
                              row["validated_by"], row["validate_date"])
            cursor += timedelta(days=1)


def requests_between(conn, user_ids: list[int], start: date, end: date):
    """Demandes de télétravail des comptes donnés, en attente d'abord."""
    if not user_ids:
        return []
    return conn.execute(
        """
        SELECT h.id_leave, h.id_user, u.first_name, u.last_name,
               h.start_date, h.end_date, h.validated_by, h.validate_date
        FROM leave_home_office AS h
        JOIN users AS u ON u.id_user = h.id_user
        WHERE h.id_user = ANY(%s)
          AND h.end_date >= %s
          AND h.start_date <= %s
        ORDER BY (h.validated_by IS NULL) DESC, h.start_date, u.last_name
        """,
        (user_ids, start, end),
    ).fetchall()


def get_by_id(conn, record_id: int):
    """Retourne un jour de télétravail, ou None."""
    return conn.execute(
        """
        SELECT h.id_leave, h.id_user, u.first_name, u.last_name,
               h.start_date, h.end_date, h.validated_by, h.validate_date
        FROM leave_home_office AS h
        JOIN users AS u ON u.id_user = h.id_user
        WHERE h.id_leave = %s
        """,
        (record_id,),
    ).fetchone()


def delete_by_id(conn, record_id: int):
    """Supprime un jour de télétravail par son identifiant."""
    conn.execute("DELETE FROM leave_home_office WHERE id_leave = %s", (record_id,))


def mark_validated(conn, record_id: int, manager_id: int, validated_at):
    """Enregistre le manager et la date de validation de ce jour."""
    return conn.execute(
        """
        UPDATE leave_home_office
        SET validated_by = %s, validate_date = %s
        WHERE id_leave = %s
        RETURNING id_leave
        """,
        (manager_id, validated_at, record_id),
    ).fetchone()
