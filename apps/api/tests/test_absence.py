from datetime import date

from app.services.absence_rules import (
    booking_rejection,
    dates_covered,
    remaining_ranges,
)


CONTRACT = {"home_office": "Y", "day_week": 2, "holiday_by_year": 2}


def period(start, end):
    return {"start_date": date.fromisoformat(start), "end_date": date.fromisoformat(end)}


def test_dates_covered_clips_ranges_to_the_window():
    covered = dates_covered([period("2026-11-13", "2026-11-18")], date(2026, 11, 16), date(2026, 11, 20))
    assert covered == {
        date(2026, 11, 16),
        date(2026, 11, 17),
        date(2026, 11, 18),
    }


def test_removing_a_day_splits_the_period():
    assert remaining_ranges(date(2026, 11, 16), date(2026, 11, 18), date(2026, 11, 17)) == [
        (date(2026, 11, 16), date(2026, 11, 16)),
        (date(2026, 11, 18), date(2026, 11, 18)),
    ]
    assert remaining_ranges(date(2026, 11, 16), date(2026, 11, 16), date(2026, 11, 16)) == []


def test_booking_rejects_past_dates():
    today = date(2026, 12, 24)
    assert "passées" in booking_rejection(
        date(2026, 12, 23), "home", CONTRACT, [], [], today
    )
    assert booking_rejection(today, "holiday", CONTRACT, [], [], today) is None


def test_home_office_rejects_weekends_and_missing_entitlement():
    monday = date(2026, 11, 16)
    assert "week-ends" in booking_rejection(date(2026, 11, 15), "home", CONTRACT, [], [])
    assert "contrat actif" in booking_rejection(monday, "home", None, [], [])
    assert "ne prévoit pas" in booking_rejection(
        monday, "home", {**CONTRACT, "home_office": "N"}, [], []
    )


def test_home_office_quota_counts_weekdays_of_the_same_week_only():
    monday = date(2026, 11, 16)
    tuesday = date(2026, 11, 17)
    next_monday = date(2026, 11, 23)
    rows = [period("2026-11-16", "2026-11-17")]
    assert booking_rejection(monday, "home", CONTRACT, rows, []) is None
    assert "Quota de télétravail" in booking_rejection(
        date(2026, 11, 18), "home", CONTRACT, rows, []
    )
    assert booking_rejection(next_monday, "home", CONTRACT, rows, []) is None
    assert booking_rejection(tuesday, "home", CONTRACT, [], [period("2026-11-17", "2026-11-17")]) == (
        "Ce jour est déjà un congé."
    )


def test_holiday_quota_is_per_calendar_year_and_ignores_weekends():
    rows = [period("2026-08-03", "2026-08-09")]
    assert booking_rejection(date(2026, 8, 3), "holiday", CONTRACT, [], rows) is None
    assert "Quota de congés" in booking_rejection(date(2026, 8, 10), "holiday", CONTRACT, [], rows)
    assert booking_rejection(date(2027, 1, 4), "holiday", CONTRACT, [], rows) is None
    assert booking_rejection(date(2026, 8, 10), "holiday", CONTRACT, [period("2026-08-10", "2026-08-10")], []) == (
        "Ce jour est déjà en télétravail."
    )


def test_annotated_days_keep_each_period_validation():
    from app.services.absence_rules import annotated_days

    rows = [
        {"start_date": date(2026, 11, 16), "end_date": date(2026, 11, 16), "validated_by": None},
        {"start_date": date(2026, 11, 17), "end_date": date(2026, 11, 18), "validated_by": 4},
    ]
    assert annotated_days(rows, date(2026, 11, 16), date(2026, 11, 20)) == [
        {"date": date(2026, 11, 16), "validated": False},
        {"date": date(2026, 11, 17), "validated": True},
        {"date": date(2026, 11, 18), "validated": True},
    ]


def test_adjacent_holiday_days_merge_and_a_gap_does_not():
    from app.services.absence_rules import merged_span

    monday = date(2026, 11, 16)
    rows = [
        period("2026-11-16", "2026-11-17"),
        period("2026-11-19", "2026-11-20"),
        period("2026-11-25", "2026-11-25"),
    ]
    assert merged_span(date(2026, 11, 18), rows) == (monday, date(2026, 11, 20))
    assert merged_span(date(2026, 11, 23), rows) == (date(2026, 11, 23), date(2026, 11, 23))
