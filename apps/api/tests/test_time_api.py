from datetime import date, datetime, time
from decimal import Decimal
from unittest.mock import MagicMock, patch
import pytest
from fastapi import HTTPException
from app.repositories.time_repository import clock, load_scope
from app.routers.time import time_data
from app.services.timekeeping_service import user_time, presence


def instant(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def fixture_data():
    return {
        "users": [{"id_user": 3}],
        "teams": [],
        "leaves": [],
        "contracts": [
            {
                "id_user": 3,
                "start_date": date(2026, 1, 1),
                "end_date": None,
                "weekly_hours": Decimal("35"),
                "expected_start": time(9),
                "late_tolerance_minutes": 5,
                "overtime_threshold_hours": 0,
            }
        ],
        "sessions": [
            {
                "id_work_session": 12,
                "id_user": 3,
                "start_at": instant("2026-10-02T07:06:00Z"),
                "end_at": instant("2026-10-02T14:36:00Z"),
                "work_mode": "remote",
            }
        ],
    }


def test_decimal_hours_lateness_and_utc_contract():
    data = fixture_data()
    result = user_time(
        data, 3, date(2026, 10, 2), date(2026, 10, 2), instant("2026-10-02T18:00:00Z")
    )
    entry = result["work-sessions"][0]
    assert entry["hours"] == 7.5
    assert entry["status"] == "late"
    assert entry["start_at"] == "2026-10-02T07:06:00Z"
    assert result["daily"] == [
        {"date": "2026-10-02", "label": "Ven", "hours": 7.5, "onsite": 0, "remote": 7.5}
    ]
    assert result["time-summary"]["late_count"] == 1


def test_open_session_null_hours_and_midnight_missing():
    data = fixture_data()
    data["sessions"][0]["end_at"] = None
    for now, status in [
        ("2026-10-02T18:00:00Z", "ongoing"),
        ("2026-10-03T06:00:00Z", "missing"),
    ]:
        entry = user_time(data, 3, date(2026, 10, 2), date(2026, 10, 2), instant(now))[
            "work-sessions"
        ][0]
        assert entry["status"] == status
        assert entry["hours"] is None and entry["end_at"] is None


def test_leave_overrides_late_presence():
    data = fixture_data()
    data["leaves"] = [
        {"id_user": 3, "start_date": date(2026, 10, 2), "end_date": date(2026, 10, 2)}
    ]
    assert (
        presence(data, date(2026, 10, 2), instant("2026-10-02T18:00:00Z"))[0][
            "presence"
        ]
        == "off"
    )


@pytest.mark.parametrize(
    "now,status",
    [("2026-10-02T06:30:00Z", "pending"), ("2026-10-02T07:10:00Z", "absent")],
)
def test_missing_arrival_is_pending_until_expected_start(now, status):
    data = fixture_data()
    data["sessions"] = []
    assert presence(data, date(2026, 10, 2), instant(now))[0]["presence"] == status


@pytest.mark.parametrize(
    "now,status",
    [("2026-10-02T06:00:00Z", "remote"), ("2026-10-02T09:00:00Z", "absent")],
)
def test_overnight_session_counts_while_in_progress(now, status):
    data = fixture_data()
    data["sessions"][0]["start_at"] = instant("2026-10-01T20:00:00Z")
    data["sessions"][0]["end_at"] = None
    assert presence(data, date(2026, 10, 2), instant(now))[0]["presence"] == status


def test_overnight_session_is_ongoing_the_next_morning():
    data = fixture_data()
    data["sessions"][0]["start_at"] = instant("2026-10-01T20:00:00Z")
    data["sessions"][0]["end_at"] = None
    entry = user_time(
        data, 3, date(2026, 10, 1), date(2026, 10, 2), instant("2026-10-02T06:00:00Z")
    )["work-sessions"][0]
    assert entry["status"] == "ongoing"


def test_time_data_loads_only_requested_user_from_first_monday():
    with patch("app.routers.time.load_scope", return_value=fixture_data()) as load:
        time_data(3, date(2026, 10, 8), date(2026, 10, 9), {"id_user": 3})
    load.assert_called_once_with(
        {"id_user": 3}, date(2026, 10, 9), user_id=3, since=date(2026, 10, 5)
    )


def test_out_of_scope_user_is_forbidden():
    with patch("app.routers.time.load_scope", return_value={"users": []}):
        with pytest.raises(HTTPException) as error:
            time_data(99, date(2026, 10, 1), date(2026, 10, 2), {"id_user": 3})
        assert error.value.status_code == 403


def test_invalid_period_is_rejected_before_database_read():
    with patch("app.routers.time.load_scope") as load:
        with pytest.raises(HTTPException) as error:
            time_data(3, date(2026, 10, 2), date(2026, 10, 1), {"id_user": 3})
        assert error.value.status_code == 422
        load.assert_not_called()


@pytest.mark.parametrize(
    "path",
    [
        "/api/users/3/work-sessions",
        "/api/users/3/hours/daily",
        "/api/users/3/hours/weekly",
        "/api/users/3/time-summary",
        "/api/dashboard/kpis",
        "/api/dashboard/hours",
        "/api/dashboard/presence",
        "/api/dashboard/activity",
        "/api/teams",
    ],
)
def test_routes_require_authentication(client, path):
    assert client.get(path).status_code == 401


@pytest.mark.parametrize(
    "path", ["/api/work-sessions/clock-in", "/api/work-sessions/clock-out"]
)
def test_clock_requires_authentication(client, path):
    assert client.post(path, json={"mode": "onsite"}).status_code == 401


@pytest.mark.parametrize(
    "mode,active", [("onsite", [{"id_work_session": 1}]), (None, [])]
)
def test_clock_conflicts_lock_employee_before_reading_open_sessions(mode, active):
    conn = MagicMock()
    conn.__enter__.return_value = conn
    conn.execute.return_value.fetchall.return_value = active
    with patch("app.repositories.time_repository.get_connection", return_value=conn):
        with pytest.raises(HTTPException) as error:
            clock(3, mode)
    assert error.value.status_code == 409
    assert "FOR UPDATE" in conn.execute.call_args_list[0].args[0]
    assert conn.execute.call_count == 2


@pytest.mark.parametrize("mode", [None, "onsite"])
@pytest.mark.parametrize(
    "now_value,bound_value",
    [
        # During the day, sessions started since Paris midnight are current.
        ("2026-10-31T15:00:00Z", "2026-10-30T23:00:00Z"),
        ("2026-07-01T15:00:00Z", "2026-06-30T22:00:00Z"),
        ("2026-10-25T20:00:00Z", "2026-10-24T22:00:00Z"),
        # Shortly after midnight, last evening's arrival is still current.
        ("2026-10-30T23:30:00Z", "2026-10-30T11:30:00Z"),
        ("2026-07-01T22:30:00Z", "2026-07-01T10:30:00Z"),
        ("2026-10-25T02:30:00Z", "2026-10-24T14:30:00Z"),
    ],
)
def test_clock_only_considers_sessions_still_in_progress(mode, now_value, bound_value):
    now = instant(now_value)
    bound = instant(bound_value)
    conn = MagicMock()
    conn.__enter__.return_value = conn
    conn.execute.return_value.fetchall.return_value = []
    with (
        patch("app.repositories.time_repository.get_connection", return_value=conn),
        patch("app.repositories.time_repository.datetime") as clock_datetime,
    ):
        clock_datetime.now.return_value = now
        clock_datetime.combine.side_effect = datetime.combine
        if mode is None:
            with pytest.raises(HTTPException) as error:
                clock(3)
            assert error.value.status_code == 409
            assert conn.execute.call_count == 2
        else:
            clock(3, mode)
            assert conn.execute.call_args.args[1] == (3, mode, now)
    query, parameters = conn.execute.call_args_list[1].args
    assert "start_at >= %s AND start_at <= %s" in query
    assert parameters == (3, bound, now)


def test_employee_cannot_select_team_owned_by_another_manager():
    conn = MagicMock()
    conn.__enter__.return_value = conn
    conn.execute.return_value.fetchall.return_value = [{"id_team": 1, "id_user": 11}]
    with patch("app.repositories.time_repository.get_connection", return_value=conn):
        with pytest.raises(HTTPException) as error:
            load_scope({"id_user": 3, "role": "employee"}, date(2026, 10, 2), 1)
    assert error.value.status_code == 403
    assert conn.execute.call_count == 1


@pytest.mark.parametrize("team_id", [None, 2])
def test_additional_manager_can_read_assigned_teams(team_id):
    teams = [{"id_team": 1, "id_user": 2}, {"id_team": 2, "id_user": 3}]
    conn = MagicMock()
    conn.__enter__.return_value = conn
    conn.execute.return_value.fetchall.side_effect = [
        teams,
        [{"id_team": 1}, {"id_team": 2}],
        [],
        [],
        [],
        [],
    ]
    with patch("app.repositories.time_repository.get_connection", return_value=conn):
        data = load_scope(
            {"id_user": 11, "role": "manager"}, date(2026, 10, 23), team_id
        )
    expected = [1, 2] if team_id is None else [2]
    assert [team["id_team"] for team in data["teams"]] == expected
    assert conn.execute.call_args_list[2].args[1]["ids"] == expected
    assert [team["id_user"] for team in teams] == [2, 3]


def test_additional_manager_cannot_read_unassigned_team():
    conn = MagicMock()
    conn.__enter__.return_value = conn
    conn.execute.return_value.fetchall.side_effect = [
        [{"id_team": 1, "id_user": 2}, {"id_team": 2, "id_user": 3}],
        [{"id_team": 1}],
    ]
    with patch("app.repositories.time_repository.get_connection", return_value=conn):
        with pytest.raises(HTTPException) as error:
            load_scope({"id_user": 11, "role": "manager"}, date(2026, 10, 23), 2)
    assert error.value.status_code == 403
    assert conn.execute.call_count == 2


def test_empty_scope_skips_timekeeping_queries():
    conn = MagicMock()
    conn.__enter__.return_value = conn
    conn.execute.return_value.fetchall.side_effect = [[], []]
    with patch("app.repositories.time_repository.get_connection", return_value=conn):
        data = load_scope({"id_user": 3, "role": "employee"}, date(2026, 10, 2))
    assert data == {
        "users": [],
        "teams": [],
        "sessions": [],
        "contracts": [],
        "leaves": [],
    }
    assert conn.execute.call_count == 2


def test_scope_loads_timekeeping_only_for_accessible_users():
    conn = MagicMock()
    conn.__enter__.return_value = conn
    users = [{"id_user": 3}]
    sessions = [{"id_work_session": 7, "id_user": 3}]
    contracts = [{"id_contract": 2, "id_user": 3}]
    leaves = [{"id_user": 3}]
    conn.execute.return_value.fetchall.side_effect = [
        [],
        users,
        sessions,
        contracts,
        leaves,
    ]
    with patch("app.repositories.time_repository.get_connection", return_value=conn):
        data = load_scope({"id_user": 3, "role": "employee"}, date(2026, 10, 2))
    assert data == {
        "users": users,
        "teams": [],
        "sessions": sessions,
        "contracts": contracts,
        "leaves": leaves,
    }
    for call in conn.execute.call_args_list[2:]:
        assert call.args[1] == ([3],)


@pytest.mark.parametrize('threshold, expected_overtime', [(0, 2.5), (1.5, 1.0)])
def test_summary_exposes_contract_threshold_and_applies_it(threshold, expected_overtime):
    data = fixture_data()
    data['contracts'][0]['weekly_hours'] = 5
    data['contracts'][0]['overtime_threshold_hours'] = Decimal(str(threshold))
    result = user_time(
        data, 3, date(2026, 10, 2), date(2026, 10, 2), instant('2026-10-02T18:00:00Z')
    )['time-summary']
    assert result['overtime_threshold_hours'] == threshold
    assert result['overtime_hours'] == expected_overtime


@pytest.mark.parametrize('arrival, expected_minutes', [
    ('2026-10-02T06:55:00Z', None),
    ('2026-10-02T07:04:59Z', None),
    ('2026-10-02T07:05:00Z', 5),
    ('2026-10-02T07:06:00Z', 6),
    ('2026-10-02T08:15:00Z', 75),
    ('2026-11-02T08:06:00Z', 6),
])
def test_late_minutes_uses_paris_expected_start_and_tolerance(arrival, expected_minutes):
    from app.services.timekeeping_service import session_view
    data = fixture_data()
    session = data['sessions'][0]
    session['start_at'] = instant(arrival)
    session['end_at'] = None
    result = session_view(session, data, instant(arrival))
    assert result['late_minutes'] == expected_minutes


def test_afternoon_return_does_not_count_as_another_late_arrival():
    from app.services.timekeeping_service import session_view
    data = fixture_data()
    afternoon = {**data['sessions'][0], 'id_work_session': 13,
                 'start_at': instant('2026-10-02T12:00:00Z')}
    data['sessions'].append(afternoon)
    result = session_view(afternoon, data, instant('2026-10-02T18:00:00Z'))
    assert result['late_minutes'] is None
