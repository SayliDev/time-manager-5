"""Contract hours belong to the active contract, independently of user fields."""
import pytest
from pydantic import ValidationError

from app.routers.users_routers import UserCreate


@pytest.mark.parametrize('hours', [35, 20, 30, 25])
def test_create_stores_hours_in_contract(db, hours):
    repository = db.load('users_repository')
    db.cursor.fetchone.return_value = {'id_user': 42}

    user = repository.create(first_name='Alice', last_name='Martin',
                             email='alice@example.com', contract_weekly_hours=hours)

    assert user['contract_weekly_hours'] == hours
    user_insert, contract_insert = db.cursor.execute.call_args_list
    assert 'contract_weekly_hours' not in user_insert.args[0].as_string()
    assert 'INSERT INTO contract' in contract_insert.args[0]
    assert contract_insert.args[1] == (42, hours)


@pytest.mark.parametrize('existing', [True, False])
def test_update_targets_current_contract_or_creates_one(db, existing):
    repository = db.load('users_repository')
    expected = {'id_user': 42, 'contract_weekly_hours': 20}
    db.cursor.fetchone.side_effect = [
        {'id_user': 42}, {'id_contract': 7} if existing else None, expected,
    ]

    assert repository.update(42, contract_weekly_hours=20) == expected

    calls = db.cursor.execute.call_args_list
    assert 'start_date <= CURRENT_DATE' in calls[1].args[0]
    assert 'end_date >= CURRENT_DATE' in calls[1].args[0]
    assert 'ORDER BY start_date DESC, id_contract DESC' in calls[1].args[0]
    assert calls[2].args[1] == ((20, 7) if existing else (42, 20))


def test_read_projects_active_contract_without_exposing_password(db):
    repository = db.load('users_repository')
    repository.get_all()
    query = db.cursor.execute.call_args.args[0].as_string()
    assert 'c.weekly_hours' in query
    assert 'c.start_date <= CURRENT_DATE' in query
    assert 'c.end_date >= CURRENT_DATE' in query
    assert 'ORDER BY c.start_date DESC, c.id_contract DESC' in query
    assert 'password_hash' not in query


@pytest.mark.parametrize('hours', [0, 21, 40, None])
def test_user_creation_rejects_invalid_contract_hours(hours):
    with pytest.raises(ValidationError):
        UserCreate(first_name='Alice', last_name='Martin', email='alice@example.com',
                   password='Secret123', contract_weekly_hours=hours)
