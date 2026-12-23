"""CRUD des équipes avec Psycopg 3.

Chaque fonction ouvre sa connexion via get_connection().
Les permissions métier sont vérifiées dans le service.
"""

from datetime import date
from typing import Any

from psycopg import sql
from psycopg.rows import dict_row

from app.db.database_conn import get_connection


MODIFIABLE_FIELDS = frozenset({
    "name",
    "description",
    "id_departement",
})


class TeamAllocationConflict(ValueError):
    """Raised when a member already has an active allocation elsewhere."""


def _validate_active_members(
    cursor,
    member_ids: list[int],
    effective_date: date,
    team_id: int | None = None,
) -> None:
    ids = sorted(set(member_ids))
    if not ids:
        return

    cursor.execute(
        """SELECT id_user, desactive_at, role
           FROM public.users
           WHERE id_user=ANY(%s)
           ORDER BY id_user
           FOR UPDATE""",
        (ids,),
    )
    rows = cursor.fetchall()
    found = {row["id_user"]: row for row in rows}
    if len(found) != len(ids):
        raise ValueError("Un membre sélectionné est introuvable.")
    if any(found[user_id]["desactive_at"] is not None for user_id in ids):
        raise ValueError("Un membre désactivé ne peut pas être affecté à une équipe.")
    if any(found[user_id]["role"] != "employe" for user_id in ids):
        raise ValueError("Seuls les employés peuvent être membres d’une équipe.")

    query = """SELECT id_user
               FROM public.team_allocation
               WHERE id_user=ANY(%s) AND start_at<=%s
                 AND (end_at IS NULL OR end_at>%s)"""
    params: tuple[Any, ...] = (ids, effective_date, effective_date)
    if team_id is not None:
        query += " AND id_team<>%s"
        params += (team_id,)
    cursor.execute(query, params)
    if cursor.fetchone() is not None:
        raise TeamAllocationConflict(
            "Un membre sélectionné possède déjà une affectation active dans une autre équipe."
        )


def get_all() -> list[dict[str, Any]]:
    """Retourne toutes les équipes, triées par identifiant."""
    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(
                """
                SELECT *
                FROM public.team
                ORDER BY id_team
                """
            )
            return cursor.fetchall()


def get_by_id(team_id: int) -> dict[str, Any] | None:
    """Retourne une équipe, ou None si elle n'existe pas."""
    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(
                """
                SELECT *
                FROM public.team
                WHERE id_team = %s
                """,
                (team_id,),
            )
            return cursor.fetchone()


def archive(team_id: int, archived_at: date) -> bool:
    """Archive a team and close its active allocations without losing history."""
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                """UPDATE public.team_allocation
                   SET end_at=%s
                   WHERE id_team=%s AND start_at<=%s
                     AND (end_at IS NULL OR end_at>%s)""",
                (archived_at, team_id, archived_at, archived_at),
            )
            cursor.execute(
                """UPDATE public.team SET archived_at=%s
                   WHERE id_team=%s AND archived_at IS NULL
                   RETURNING id_team""",
                (archived_at, team_id),
            )
            return cursor.fetchone() is not None


def create(
    *,
    name: str,
    manager_ids: list[int],
    id_departement: int,
    description: str | None = None,
) -> dict[str, Any]:
    """Create a team and all manager relationships atomically."""
    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(
                """
                INSERT INTO public.team (
                    name,
                    description,
                    id_departement
                )
                VALUES (%s, %s, %s)
                RETURNING *
                """,
                (name, description, id_departement),
            )

            team = cursor.fetchone()

            if team is None:
                raise RuntimeError(
                    "La création de l'équipe n'a retourné aucune ligne."
                )

            for manager_id in dict.fromkeys(manager_ids):
                cursor.execute(
                    "INSERT INTO public.team_manager (id_team, id_user) VALUES (%s, %s)",
                    (team["id_team"], manager_id),
                )

            return team


def create_with_members(
    *,
    name: str,
    manager_ids: list[int],
    id_departement: int,
    description: str | None,
    member_ids: list[int],
    effective_date: date,
) -> dict[str, Any]:
    """Create a team, its managers and active member allocations atomically."""
    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            _validate_active_members(cursor, member_ids, effective_date)
            cursor.execute(
                """INSERT INTO public.team (name, description, id_departement)
                   VALUES (%s, %s, %s) RETURNING *""",
                (name, description, id_departement),
            )
            team = cursor.fetchone()
            if team is None:
                raise RuntimeError("La création de l’équipe n’a retourné aucune ligne.")
            for manager_id in dict.fromkeys(manager_ids):
                cursor.execute(
                    """INSERT INTO public.team_manager (id_team, id_user)
                       VALUES (%s, %s)""",
                    (team["id_team"], manager_id),
                )
            for member_id in dict.fromkeys(member_ids):
                cursor.execute(
                    """INSERT INTO public.team_allocation (start_at, id_user, id_team)
                       VALUES (%s, %s, %s)""",
                    (effective_date, member_id, team["id_team"]),
                )
            return team


def update_with_members(
    team_id: int,
    *,
    name: str,
    description: str | None,
    id_departement: int,
    member_ids: list[int],
    manager_ids: list[int],
    effective_date: date,
) -> dict[str, Any] | None:
    """Update a team and reconcile assignments, preserving end-exclusive history."""
    desired_member_ids = set(member_ids)
    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(
                "SELECT id_team FROM public.team WHERE id_team=%s FOR UPDATE",
                (team_id,),
            )
            if cursor.fetchone() is None:
                return None

            cursor.execute(
                """SELECT DISTINCT id_user FROM public.team_allocation
                   WHERE id_team=%s AND start_at<=%s
                     AND (end_at IS NULL OR end_at>%s)""",
                (team_id, effective_date, effective_date),
            )
            current_member_ids = {row["id_user"] for row in cursor.fetchall()}
            removed_member_ids = current_member_ids - desired_member_ids
            added_member_ids = desired_member_ids - current_member_ids

            _validate_active_members(cursor, list(desired_member_ids), effective_date, team_id)

            if removed_member_ids:
                cursor.execute(
                    """UPDATE public.team_allocation
                       SET end_at=%s
                       WHERE id_team=%s AND id_user=ANY(%s)
                         AND start_at<=%s
                         AND (end_at IS NULL OR end_at>%s)""",
                    (
                        effective_date,
                        team_id,
                        list(removed_member_ids),
                        effective_date,
                        effective_date,
                    ),
                )

            for member_id in added_member_ids:
                cursor.execute(
                    """INSERT INTO public.team_allocation (start_at, id_user, id_team)
                       VALUES (%s, %s, %s)""",
                    (effective_date, member_id, team_id),
                )

            cursor.execute(
                """UPDATE public.team
                   SET name=%s, description=%s, id_departement=%s
                   WHERE id_team=%s RETURNING *""",
                (name, description, id_departement, team_id),
            )
            team = cursor.fetchone()
            cursor.execute("DELETE FROM public.team_manager WHERE id_team=%s", (team_id,))
            for manager_id in dict.fromkeys(manager_ids):
                cursor.execute(
                    "INSERT INTO public.team_manager (id_team, id_user) VALUES (%s, %s)",
                    (team_id, manager_id),
                )
            return team


def managers_by_team(team_ids: list[int]) -> dict[int, list[int]]:
    """Return all managers stored in team_manager, grouped by team."""
    if not team_ids:
        return {}
    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(
                """SELECT id_team, id_user
                   FROM public.team_manager
                   WHERE id_team = ANY(%s)
                   ORDER BY id_user""",
                (team_ids,),
            )
            grouped: dict[int, list[int]] = {}
            for row in cursor.fetchall():
                grouped.setdefault(row["id_team"], []).append(row["id_user"])
            return grouped


def require_manager_roles(user_ids: list[int]) -> None:
    """Reject ids that are missing or are not a manager or an admin."""
    if not user_ids:
        return
    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(
                """SELECT id_user, role, desactive_at
                   FROM public.users
                   WHERE id_user = ANY(%s)""",
                (user_ids,),
            )
            found = {row["id_user"]: row for row in cursor.fetchall()}
    if any(user_id not in found for user_id in user_ids):
        raise ValueError("Manager introuvable.")
    if any(found[user_id]["role"] not in {"manager", "admin"} for user_id in user_ids):
        raise ValueError("Seuls les managers et les administrateurs peuvent diriger une équipe.")
    if any(found[user_id]["desactive_at"] is not None for user_id in user_ids):
        raise ValueError("Un manager désactivé ne peut pas diriger une équipe.")


def update(
    team_id: int,
    **changes: Any,
) -> dict[str, Any] | None:
    """Modifie les champs fournis et retourne la ligne, ou None.

    Un champ omis reste inchangé.
    None écrit SQL NULL si la colonne le permet.
    """
    if not changes:
        raise ValueError("Fournir au moins un champ à modifier.")

    invalid_fields = changes.keys() - MODIFIABLE_FIELDS

    if invalid_fields:
        raise ValueError(
            f"Champs non modifiables : {', '.join(sorted(invalid_fields))}"
        )

    assignments = sql.SQL(", ").join(
        sql.SQL("{} = %s").format(sql.Identifier(field))
        for field in changes
    )

    query = sql.SQL(
        """
        UPDATE public.team
        SET {}
        WHERE id_team = %s
        RETURNING *
        """
    ).format(assignments)

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(
                query,
                (*changes.values(), team_id),
            )
            return cursor.fetchone()
