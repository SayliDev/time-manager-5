"""Unit tests for team create, update, managers and member validation."""

from datetime import date

import pytest

DAY = date(2026, 10, 13)
TEAM = {
    "id_team": 9,
    "name": "Support",
    "description": None,
    "id_departement": 1,
}


def test_create_inserts_the_team_and_its_managers(db, sql_text, check_context):
    team = db.load("team")
    db.cursor.fetchone.return_value = TEAM

    assert team.create(name="Support", manager_ids=[2, 2, 4], id_departement=1) == TEAM

    queries = [" ".join(call.args[0].split()).lower() for call in db.cursor.execute.call_args_list]
    assert "insert into" in queries[0] and "team" in queries[0]
    assert db.cursor.execute.call_args_list[1].args[1] == (9, 2)
    assert db.cursor.execute.call_args_list[2].args[1] == (9, 4)
    check_context(db)


def test_create_without_returning_row_raises(db):
    team = db.load("team")
    db.cursor.fetchone.return_value = None
    with pytest.raises(RuntimeError):
        team.create(name="Support", manager_ids=[2], id_departement=1)


def test_create_with_members_allows_a_team_without_members(db):
    team = db.load("team")
    db.cursor.fetchone.return_value = TEAM
    assert team.create_with_members(
        name="Support",
        manager_ids=[2],
        id_departement=1,
        description=None,
        member_ids=[],
        effective_date=DAY,
    ) == TEAM


def test_create_with_members_without_returning_row_raises(db):
    team = db.load("team")
    db.cursor.fetchone.return_value = None
    with pytest.raises(RuntimeError):
        team.create_with_members(
            name="Support",
            manager_ids=[2],
            id_departement=1,
            description=None,
            member_ids=[],
            effective_date=DAY,
        )


def test_create_with_members_validates_employees_then_inserts(db):
    team = db.load("team")
    db.cursor.fetchall.return_value = [
        {"id_user": 3, "desactive_at": None, "role": "employe"},
    ]
    db.cursor.fetchone.side_effect = [None, TEAM]

    result = team.create_with_members(
        name="Support",
        manager_ids=[2],
        id_departement=1,
        description=None,
        member_ids=[3],
        effective_date=DAY,
    )

    assert result == TEAM
    inserts = [
        call.args[0] if isinstance(call.args[0], str) else call.args[0].as_string()
        for call in db.cursor.execute.call_args_list
    ]
    joined = " ".join(" ".join(query.split()).lower() for query in inserts)
    assert "insert into public.team " in joined or "insert into public.team(" in joined.replace(" (", "(")
    assert "team_manager" in joined
    assert "team_allocation" in joined


def test_create_with_members_rejects_a_manager_as_member(db):
    team = db.load("team")
    db.cursor.fetchall.return_value = [
        {"id_user": 2, "desactive_at": None, "role": "manager"},
    ]
    with pytest.raises(ValueError, match="employés"):
        team.create_with_members(
            name="Support",
            manager_ids=[2],
            id_departement=1,
            description=None,
            member_ids=[2],
            effective_date=DAY,
        )


def test_create_with_members_rejects_unknown_or_inactive_users(db):
    team = db.load("team")
    db.cursor.fetchall.return_value = []
    with pytest.raises(ValueError, match="introuvable"):
        team.create_with_members(
            name="Support",
            manager_ids=[2],
            id_departement=1,
            description=None,
            member_ids=[3],
            effective_date=DAY,
        )

    db.cursor.fetchall.return_value = [
        {"id_user": 3, "desactive_at": DAY, "role": "employe"},
    ]
    with pytest.raises(ValueError, match="désactivé"):
        team.create_with_members(
            name="Support",
            manager_ids=[2],
            id_departement=1,
            description=None,
            member_ids=[3],
            effective_date=DAY,
        )


def test_create_with_members_rejects_allocation_conflict(db):
    team = db.load("team")
    db.cursor.fetchall.return_value = [
        {"id_user": 3, "desactive_at": None, "role": "employe"},
    ]
    db.cursor.fetchone.return_value = {"id_user": 3}
    with pytest.raises(team.TeamAllocationConflict):
        team.create_with_members(
            name="Support",
            manager_ids=[2],
            id_departement=1,
            description=None,
            member_ids=[3],
            effective_date=DAY,
        )


def test_update_with_members_reconciles_members_and_managers(db):
    team = db.load("team")

    def fetchall():
        query = " ".join(str(db.cursor.execute.call_args.args[0]).split()).lower()
        if "from public.users" in query:
            return [
                {"id_user": 5, "desactive_at": None, "role": "employe"},
            ]
        return [{"id_user": 3}]

    def fetchone():
        query = " ".join(str(db.cursor.execute.call_args.args[0]).split()).lower()
        if "returning *" in query:
            return TEAM
        if "from public.team_allocation" in query:
            return None
        return {"id_team": 9}

    db.cursor.fetchall.side_effect = fetchall
    db.cursor.fetchone.side_effect = fetchone

    result = team.update_with_members(
        9,
        name="Support",
        description="Helpdesk",
        id_departement=1,
        member_ids=[5],
        manager_ids=[2],
        effective_date=DAY,
    )

    assert result == TEAM
    queries = [
        " ".join((call.args[0] if isinstance(call.args[0], str) else call.args[0].as_string()).split()).lower()
        for call in db.cursor.execute.call_args_list
    ]
    assert any("update public.team_allocation" in query for query in queries)
    assert any("insert into public.team_allocation" in query for query in queries)
    assert any("delete from public.team_manager" in query for query in queries)


def test_update_with_members_returns_none_when_team_is_missing(db):
    team = db.load("team")
    db.cursor.fetchone.return_value = None
    assert team.update_with_members(
        9,
        name="Support",
        description=None,
        id_departement=1,
        member_ids=[],
        manager_ids=[2],
        effective_date=DAY,
    ) is None


def test_managers_by_team_groups_rows_and_skips_empty_input(db):
    team = db.load("team")
    assert team.managers_by_team([]) == {}
    db.factory.assert_not_called()

    db.cursor.fetchall.return_value = [
        {"id_team": 9, "id_user": 2},
        {"id_team": 9, "id_user": 4},
        {"id_team": 10, "id_user": 2},
    ]
    assert team.managers_by_team([9, 10]) == {9: [2, 4], 10: [2]}


def test_require_manager_roles_accepts_managers_and_admins(db):
    team = db.load("team")
    team.require_manager_roles([])
    db.factory.assert_not_called()

    db.cursor.fetchall.return_value = [
        {"id_user": 1, "role": "admin", "desactive_at": None},
        {"id_user": 2, "role": "manager", "desactive_at": None},
    ]
    team.require_manager_roles([1, 2])


@pytest.mark.parametrize(
    "rows, user_ids, match",
    [
        ([], [2], "introuvable"),
        ([{"id_user": 3, "role": "employe", "desactive_at": None}], [3], "managers"),
        ([{"id_user": 2, "role": "manager", "desactive_at": DAY}], [2], "désactivé"),
    ],
)
def test_require_manager_roles_rejects_invalid_users(db, rows, user_ids, match):
    team = db.load("team")
    db.cursor.fetchall.return_value = rows
    with pytest.raises(ValueError, match=match):
        team.require_manager_roles(user_ids)
