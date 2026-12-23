"""CRUD des utilisateurs avec Psycopg 3.

Chaque fonction ouvre sa connexion via get_connection().
Les résultats excluent password_hash.
Les erreurs PostgreSQL sont propagées à l'appelant.

Les autorisations, notamment les changements de rôle, et le hachage
des mots de passe sont gérés dans le service.
"""

from typing import Any

from psycopg import sql
from psycopg.rows import dict_row

from app.db.database_conn import get_connection


PUBLIC_COLUMNS = sql.SQL(
    "id_user, first_name, last_name, email, "
    "role, phone, creat_at, desactive_at"
)

TABLE = sql.Identifier("users")


MODIFIABLE_FIELDS = frozenset({
    "first_name",
    "last_name",
    "email",
    "password_hash",
    "role",
    "phone",
    "desactive_at",
})


def get_all() -> list[dict[str, Any]]:
    """Retourne tous les utilisateurs, y compris ceux désactivés."""
    query = sql.SQL(
        "SELECT {} FROM {} ORDER BY id_user"
    ).format(PUBLIC_COLUMNS, TABLE)

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(query)
            return cursor.fetchall()

# Retourne un utilisateur sans hash, ou None s'il n'existe pas
def get_by_id(record_id: int) -> dict[str, Any] | None:
    """Lit les colonnes publiques d’un utilisateur, ou retourne None.

    Le hash du mot de passe est exclu ; les droits sont vérifiés par l’appelant.
    """
    query = sql.SQL(
        "SELECT {} FROM {} WHERE id_user = %s"
    ).format(PUBLIC_COLUMNS, TABLE)

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(query, (record_id,))
            return cursor.fetchone()


def create(
    *,
    first_name: str,
    last_name: str,
    email: str,
    password_hash: str | None = None,
    role: str = "employe",
    phone: str | None = None,
) -> dict[str, Any]:

    """Insère un compte et retourne ses colonnes publiques.

    Le hash fourni est stocké tel quel ; le hachage et les contrôles de rôle
    relèvent de l’appelant, pas de cette fonction SQL.
    Les erreurs SQL, notamment un email déjà utilisé, sont propagées.
    """
    query = sql.SQL(
        """
        INSERT INTO {} (
            first_name,
            last_name,
            email,
            password_hash,
            role,
            phone
        )
        VALUES (%s, %s, %s, %s, %s, %s)
        RETURNING {}
        """
    ).format(TABLE, PUBLIC_COLUMNS)

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(
                query,
                (
                    first_name,
                    last_name,
                    email,
                    password_hash,
                    role,
                    phone,
                ),
            )

            user = cursor.fetchone()

            if user is None:
                raise RuntimeError(
                    "La création de l'utilisateur n'a retourné aucune ligne."
                )

            return user


def update(
    record_id: int,
    **changes: Any,
) -> dict[str, Any] | None:
    """Modifie les champs fournis et retourne l'utilisateur sans hash.

    Retourne None si l'utilisateur n'existe pas.
    Un champ omis reste inchangé.
    None écrit SQL NULL si la colonne le permet.
    id_user et creat_at ne sont pas modifiables.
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
        UPDATE {}
        SET {}
        WHERE id_user = %s
        RETURNING {}
        """
    ).format(TABLE, assignments, PUBLIC_COLUMNS)

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(
                query,
                (*changes.values(), record_id),
            )
            return cursor.fetchone()


def delete(record_id: int) -> bool:
    """Supprime définitivement l'utilisateur ; True s'il existait.

    Une référence depuis une autre table peut bloquer la suppression
    et provoquer une erreur PostgreSQL ForeignKeyViolation.
    Aucune suppression en cascade ici.
    """
    with get_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                sql.SQL(
                    """
                    DELETE FROM {}
                    WHERE id_user = %s
                    RETURNING id_user
                    """
                ).format(TABLE),
                (record_id,),
            )
            return cursor.fetchone() is not None


def deactivate(record_id: int) -> dict[str, Any] | None:
    """Désactive le compte sans supprimer son historique.

    Conserve la date existante si le compte est déjà désactivé.
    Retourne None si l'utilisateur n'existe pas.
    Le service d'authentification doit refuser les comptes désactivés.
    """
    query = sql.SQL(
        """
        UPDATE {}
        SET desactive_at = COALESCE(desactive_at, CURRENT_TIMESTAMP)
        WHERE id_user = %s
        RETURNING {}
        """
    ).format(TABLE, PUBLIC_COLUMNS)

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(query, (record_id,))
            return cursor.fetchone()

#  Récupère un utilisateur par son email
def get_by_email(email: str) -> dict[str, Any] | None:
    query = sql.SQL(
        """
        SELECT {}
        FROM {}
        WHERE email = %s
        """
    ).format(PUBLIC_COLUMNS, TABLE)

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(query, (email,))
            return cursor.fetchone()    


def get_password_hash_by_id(record_id: int) -> str | None:
    query = sql.SQL(
        """
        SELECT password_hash
        FROM {}
        WHERE id_user = %s
        """
    ).format(TABLE)

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(query, (record_id,))
            result = cursor.fetchone()
            return result["password_hash"] if result else None

def get_team_candidates(team_id: int | None = None) -> list[dict[str, Any]]:
    """Active employees eligible as team members.

    Managers and administrators are excluded: they can manage a team,
    but they are not listed as employees.
    Without *team_id*: unassigned employees only (creation).
    With *team_id*: unassigned employees + employees currently in that team (update).
    """
    from datetime import date
    today = date.today()
    if team_id is None:
        extra = sql.SQL("")
        params: tuple = (today, today)
    else:
        extra = sql.SQL(
            """
            OR EXISTS (
                SELECT 1 FROM team_allocation ta2
                WHERE ta2.id_user = u.id_user
                  AND ta2.id_team = %s
                  AND ta2.start_at <= %s
                  AND (ta2.end_at IS NULL OR ta2.end_at > %s)
            )"""
        )
        params = (today, today, team_id, today, today)
    query = sql.SQL(
        """
        SELECT {cols} FROM {tbl} u
        WHERE u.desactive_at IS NULL
          AND u.role = 'employe'
          AND (
              NOT EXISTS (
                  SELECT 1 FROM team_allocation ta
                  WHERE ta.id_user = u.id_user
                    AND ta.start_at <= %s
                    AND (ta.end_at IS NULL OR ta.end_at > %s)
              )
              {extra}
          )
        ORDER BY u.id_user
        """
    ).format(cols=PUBLIC_COLUMNS, tbl=TABLE, extra=extra)
    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(query, params)
            return cursor.fetchall()


def get_by_oid(oid: str) -> dict[str, Any] | None:
    query = sql.SQL(
        """
        SELECT {}
        FROM {} AS u
        INNER JOIN microsoft_log AS m ON u.id_user = m.id_user
        WHERE m.oid = %s
        """
    ).format(PUBLIC_COLUMNS, TABLE)

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(query, (oid,))
            return cursor.fetchone()
