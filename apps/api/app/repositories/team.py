"""CRUD des équipes avec Psycopg 3.

Chaque fonction ouvre sa connexion via get_connection().
Les permissions métier sont vérifiées dans le service.
"""

from datetime import date
from typing import Any

from psycopg import sql
from psycopg.errors import ForeignKeyViolation
from psycopg.rows import dict_row

from app.db.database_conn import get_connection


MODIFIABLE_FIELDS = frozenset({
    "name",
    "description",
    "id_user",
    "id_departement",
})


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


def delete_with_relations(team_id: int) -> bool:
    """Delete team allocations, co-manager links, and the team atomically."""
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                "DELETE FROM public.team_allocation WHERE id_team = %s",
                (team_id,),
            )
            cursor.execute(
                "DELETE FROM public.team_manager WHERE id_team = %s",
                (team_id,),
            )
            cursor.execute(
                "DELETE FROM public.team WHERE id_team = %s RETURNING id_team",
                (team_id,),
            )
            return cursor.fetchone() is not None


def create(
    *,
    name: str,
    id_user: int,
    id_departement: int,
    description: str | None = None,
) -> dict[str, Any]:
    """Crée une équipe et retourne la ligne créée.

    id_user désigne le responsable de l'équipe.
    L'utilisateur et le département doivent déjà exister.
    """
    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(
                """
                INSERT INTO public.team (
                    name,
                    description,
                    id_user,
                    id_departement
                )
                VALUES (%s, %s, %s, %s)
                RETURNING *
                """,
                (name, description, id_user, id_departement),
            )

            team = cursor.fetchone()

            if team is None:
                raise RuntimeError(
                    "La création de l'équipe n'a retourné aucune ligne."
                )

            return team


def create_with_members(
    *,
    name: str,
    id_user: int,
    id_departement: int,
    description: str | None,
    member_ids: list[int],
    extra_manager_ids: list[int] | None = None,
) -> dict[str, Any]:
    """Create a team, its co-managers and its active member allocations atomically."""
    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(
                """INSERT INTO public.team (name, description, id_user, id_departement)
                   VALUES (%s, %s, %s, %s) RETURNING *""",
                (name, description, id_user, id_departement),
            )
            team = cursor.fetchone()
            if team is None:
                raise RuntimeError("La création de l’équipe n’a retourné aucune ligne.")
            for manager_id in dict.fromkeys(extra_manager_ids or []):
                if manager_id == id_user:
                    continue
                cursor.execute(
                    """INSERT INTO public.team_manager (id_team, id_user)
                       VALUES (%s, %s)""",
                    (team["id_team"], manager_id),
                )
            for member_id in dict.fromkeys(member_ids):
                cursor.execute(
                    """INSERT INTO public.team_allocation (start_at, id_user, id_team)
                       VALUES (%s, %s, %s)""",
                    (date.today(), member_id, team["id_team"]),
                )
            return team


def update_with_members(
    team_id: int,
    *,
    name: str,
    description: str | None,
    id_departement: int,
    member_ids: list[int],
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
            return cursor.fetchone()


def extra_managers_by_team(team_ids: list[int]) -> dict[int, list[int]]:
    """Return co-managers stored in team_manager, grouped by team."""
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
                """SELECT id_user, role
                   FROM public.users
                   WHERE id_user = ANY(%s)""",
                (user_ids,),
            )
            found = {row["id_user"]: row["role"] for row in cursor.fetchall()}
    if any(user_id not in found for user_id in user_ids):
        raise ValueError("Manager introuvable.")
    if any(found[user_id] not in {"manager", "admin"} for user_id in user_ids):
        raise ValueError("Seuls les managers peuvent diriger une équipe.")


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


def delete(team_id: int) -> bool:
    """Supprime définitivement l'équipe ; True si elle existait."""
    try:
        with get_connection() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    DELETE FROM public.team
                    WHERE id_team = %s
                    RETURNING id_team
                    """,
                    (team_id,),
                )
                return cursor.fetchone() is not None

    except ForeignKeyViolation as error:
        raise ValueError(
            "Suppression impossible : cette équipe est encore "
            "référencée par une autre table, par exemple une affectation."
        ) from error
