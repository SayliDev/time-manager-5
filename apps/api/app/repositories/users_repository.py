"""CRUD des utilisateurs avec Psycopg 3.

Chaque fonction ouvre sa connexion via get_connection().
Les résultats excluent password_hash.
Les erreurs PostgreSQL sont propagées à l'appelant.

Les autorisations, notamment les changements de rôle, et le hachage
des mots de passe sont gérés dans le service.
"""

from datetime import datetime, timezone
from typing import Any

from psycopg import sql
from psycopg.rows import dict_row

from app.db.database_conn import get_connection


PUBLIC_COLUMNS = sql.SQL(
    "id_user, first_name, last_name, email, "
    "role, phone, creat_at, desactive_at, password_set_at"
)

# Active contract wins; the same date and tie-break rules are used by the time API.
READ_COLUMNS = sql.SQL(
    "users.id_user, users.first_name, users.last_name, users.email, "
    "users.role, users.phone, users.creat_at, users.desactive_at, "
    "(SELECT c.weekly_hours FROM contract c WHERE c.id_user = users.id_user "
    "AND c.start_date <= CURRENT_DATE "
    "AND (c.end_date IS NULL OR c.end_date >= CURRENT_DATE) "
    "ORDER BY c.start_date DESC, c.id_contract DESC LIMIT 1) AS contract_weekly_hours"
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
    ).format(READ_COLUMNS, TABLE)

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
    ).format(READ_COLUMNS, TABLE)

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
    contract_weekly_hours: int = 35,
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
            password_set_at,
            role,
            phone
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s)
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
                    datetime.now(timezone.utc) if password_hash else None,
                    role,
                    phone,
                ),
            )

            user = cursor.fetchone()

            if user is None:
                raise RuntimeError(
                    "La création de l'utilisateur n'a retourné aucune ligne."
                )

            cursor.execute(
                "INSERT INTO contract (id_user, start_date, weekly_hours) "
                "VALUES (%s, CURRENT_DATE, %s)",
                (user["id_user"], contract_weekly_hours),
            )
            user["contract_weekly_hours"] = contract_weekly_hours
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
    contract_hours = changes.pop("contract_weekly_hours", None)
    if not changes and contract_hours is None:
        raise ValueError("Fournir au moins un champ à modifier.")

    invalid_fields = changes.keys() - MODIFIABLE_FIELDS

    if invalid_fields:
        raise ValueError(
            f"Champs non modifiables : {', '.join(sorted(invalid_fields))}"
        )

    if "password_hash" in changes:
        changes["password_set_at"] = (
            datetime.now(timezone.utc) if changes["password_hash"] else None
        )

    assignments = sql.SQL(", ").join(
        sql.SQL("{} = %s").format(sql.Identifier(field))
        for field in changes
    )

    if not changes:
        assignments = sql.SQL("first_name = first_name")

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
            user = cursor.fetchone()
            if user is None:
                return None
            if contract_hours is not None:
                cursor.execute(
                    "SELECT id_contract FROM contract WHERE id_user = %s "
                    "AND start_date <= CURRENT_DATE "
                    "AND (end_date IS NULL OR end_date >= CURRENT_DATE) "
                    "ORDER BY start_date DESC, id_contract DESC LIMIT 1 FOR UPDATE",
                    (record_id,),
                )
                contract = cursor.fetchone()
                if contract:
                    cursor.execute("UPDATE contract SET weekly_hours = %s WHERE id_contract = %s",
                                   (contract_hours, contract["id_contract"]))
                else:
                    cursor.execute("INSERT INTO contract (id_user, start_date, weekly_hours) VALUES (%s, CURRENT_DATE, %s)",
                                   (record_id, contract_hours))
            cursor.execute(sql.SQL("SELECT {} FROM {} WHERE id_user = %s").format(READ_COLUMNS, TABLE), (record_id,))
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
    ).format(READ_COLUMNS, TABLE)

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

def get_by_oid(oid: str) -> dict[str, Any] | None:
    query = sql.SQL(
        """
        SELECT {}
        FROM {}
        INNER JOIN microsoft_log AS m ON users.id_user = m.id_user
        WHERE m.oid = %s
        """
    ).format(READ_COLUMNS, TABLE)

    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(query, (oid,))
            return cursor.fetchone()

def get_current_managers(user_id: int) -> list[dict[str, Any]]:
    """Responsables actifs des équipes auxquelles l'employé est affecté aujourd'hui."""
    with get_connection() as connection:
        with connection.cursor(row_factory=dict_row) as cursor:
            cursor.execute(
                """
                SELECT DISTINCT manager.id_user, manager.first_name,
                    manager.last_name, manager.email
                FROM team_allocation allocation
                JOIN team ON team.id_team = allocation.id_team
                JOIN users manager ON manager.id_user = team.id_user
                WHERE allocation.id_user = %s
                    AND allocation.start_at <= CURRENT_DATE
                    AND (allocation.end_at IS NULL OR allocation.end_at >= CURRENT_DATE)
                    AND manager.desactive_at IS NULL
                    AND manager.id_user <> allocation.id_user
                ORDER BY manager.last_name, manager.first_name, manager.id_user
                """,
                (user_id,),
            )
            return cursor.fetchall()
