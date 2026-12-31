-- Nov–Dec 2026 realistic work sessions with absences.
-- Covers 2026-11-02 through 2026-12-18 (today).
-- Absence patterns per person (over ~35 weekdays):
--   Alexandre (admin): 1 sick day (Nov 18)
--   Alice (manager):   0 absent
--   Karim (manager):   2 sick days (Dec 2-3)
--   Emma:              3 days vacation (Nov 23-25), late twice
--   Lucas:             1 sick (Dec 10), works overtime otherwise
--   Chloé:             absent every Friday (alternance), half-day Dec 15
--   Hugo:              5 days vacation (Dec 7-11)
--   Léa:               2 sick (Nov 9-10), 1 personal (Dec 16)
--   Nathan:            0 absent, works long hours
--   Sarah (CDD):       4 days sick (Nov 30 – Dec 3)
--   John:              absent today Dec 18 (sick)
-- Rerunnable: skips half-days that already exist.
BEGIN;

SET LOCAL TIME ZONE 'Europe/Paris';

WITH profiles(email, user_number) AS (
    VALUES
        ('alexandre.martin.demo@example.com', 1),
        ('alice.bernard.demo@example.com', 2),
        ('karim.dubois.demo@example.com', 3),
        ('emma.petit.demo@example.com', 4),
        ('lucas.robert.demo@example.com', 5),
        ('chloe.richard.demo@example.com', 6),
        ('hugo.durand.demo@example.com', 7),
        ('lea.moreau.demo@example.com', 8),
        ('nathan.simon.demo@example.com', 9),
        ('sarah.laurent.demo@example.com', 10),
        ('john.doe.demo@example.com', 11)
),
workdays AS (
    SELECT
        DATE '2026-11-02' + day_offset AS work_day,
        EXTRACT(ISODOW FROM DATE '2026-11-02' + day_offset)::INTEGER AS weekday
    FROM generate_series(0, (DATE '2026-12-18' - DATE '2026-11-02')) AS days(day_offset)
    WHERE EXTRACT(ISODOW FROM DATE '2026-11-02' + day_offset) < 6
),
absent_days(email, absent_day) AS (
    VALUES
        -- Alexandre: 1 sick day
        ('alexandre.martin.demo@example.com', DATE '2026-11-18'),
        -- Karim: 2 sick days
        ('karim.dubois.demo@example.com', DATE '2026-12-02'),
        ('karim.dubois.demo@example.com', DATE '2026-12-03'),
        -- Emma: 3 days vacation
        ('emma.petit.demo@example.com', DATE '2026-11-23'),
        ('emma.petit.demo@example.com', DATE '2026-11-24'),
        ('emma.petit.demo@example.com', DATE '2026-11-25'),
        -- Lucas: 1 sick
        ('lucas.robert.demo@example.com', DATE '2026-12-10'),
        -- Hugo: 5 days vacation
        ('hugo.durand.demo@example.com', DATE '2026-12-07'),
        ('hugo.durand.demo@example.com', DATE '2026-12-08'),
        ('hugo.durand.demo@example.com', DATE '2026-12-09'),
        ('hugo.durand.demo@example.com', DATE '2026-12-10'),
        ('hugo.durand.demo@example.com', DATE '2026-12-11'),
        -- Léa: 2 sick + 1 personal
        ('lea.moreau.demo@example.com', DATE '2026-11-09'),
        ('lea.moreau.demo@example.com', DATE '2026-11-10'),
        ('lea.moreau.demo@example.com', DATE '2026-12-16'),
        -- Sarah: 4 sick days
        ('sarah.laurent.demo@example.com', DATE '2026-11-30'),
        ('sarah.laurent.demo@example.com', DATE '2026-12-01'),
        ('sarah.laurent.demo@example.com', DATE '2026-12-02'),
        ('sarah.laurent.demo@example.com', DATE '2026-12-03'),
        -- John: absent today
        ('john.doe.demo@example.com', DATE '2026-12-18')
),
half_days(email, half_day) AS (
    VALUES
        -- Chloé: half-day Dec 15 (morning only)
        ('chloe.richard.demo@example.com', DATE '2026-12-15')
),
friday_off(email) AS (
    VALUES ('chloe.richard.demo@example.com')
),
daily_profiles AS (
    SELECT
        p.email,
        p.user_number,
        w.work_day,
        w.weekday,
        CASE
            WHEN a.absent_day IS NOT NULL THEN TRUE
            WHEN fo.email IS NOT NULL AND w.weekday = 5 THEN TRUE
            ELSE FALSE
        END AS is_absent,
        CASE WHEN h.half_day IS NOT NULL THEN TRUE ELSE FALSE END AS is_half_day
    FROM profiles p
    CROSS JOIN workdays w
    LEFT JOIN absent_days a ON a.email = p.email AND a.absent_day = w.work_day
    LEFT JOIN half_days h ON h.email = p.email AND h.half_day = w.work_day
    LEFT JOIN friday_off fo ON fo.email = p.email
),
planned_sessions AS (
    -- Morning sessions
    SELECT
        dp.email,
        dp.work_day,
        dp.is_absent,
        CASE
            -- Emma late on Mondays
            WHEN dp.email = 'emma.petit.demo@example.com' AND dp.weekday = 1 AND NOT dp.is_absent
                THEN (dp.work_day + TIME '09:20') AT TIME ZONE 'Europe/Paris'
            -- Nathan starts early
            WHEN dp.email = 'nathan.simon.demo@example.com'
                THEN (dp.work_day + TIME '08:30') AT TIME ZONE 'Europe/Paris'
            ELSE (dp.work_day + TIME '09:00') AT TIME ZONE 'Europe/Paris'
        END AS session_start,
        (dp.work_day + TIME '12:00') AT TIME ZONE 'Europe/Paris' AS session_end,
        CASE
            WHEN dp.is_absent
                THEN (dp.work_day + TIME '08:00') AT TIME ZONE 'Europe/Paris'
            ELSE NULL
        END AS session_cancel,
        CASE
            WHEN MOD(dp.user_number + EXTRACT(DOY FROM dp.work_day)::INTEGER, 2) = 0
                THEN 'onsite' ELSE 'remote'
        END AS work_mode
    FROM daily_profiles dp
    WHERE NOT dp.is_half_day OR TRUE  -- mornings always generated

    UNION ALL

    -- Afternoon sessions
    SELECT
        dp.email,
        dp.work_day,
        dp.is_absent OR dp.is_half_day AS is_absent,
        (dp.work_day + TIME '13:00') AT TIME ZONE 'Europe/Paris' AS session_start,
        CASE
            -- Lucas works overtime
            WHEN dp.email = 'lucas.robert.demo@example.com' AND NOT dp.is_absent
                THEN (dp.work_day + TIME '18:00') AT TIME ZONE 'Europe/Paris'
            -- Nathan works late
            WHEN dp.email = 'nathan.simon.demo@example.com' AND NOT dp.is_absent
                THEN (dp.work_day + TIME '18:30') AT TIME ZONE 'Europe/Paris'
            -- Chloé leaves at 16:00 (alternance)
            WHEN dp.email = 'chloe.richard.demo@example.com' AND NOT dp.is_absent
                THEN (dp.work_day + TIME '16:00') AT TIME ZONE 'Europe/Paris'
            ELSE (dp.work_day + TIME '17:00') AT TIME ZONE 'Europe/Paris'
        END AS session_end,
        CASE
            WHEN dp.is_absent OR dp.is_half_day
                THEN (dp.work_day + TIME '08:00') AT TIME ZONE 'Europe/Paris'
            ELSE NULL
        END AS session_cancel,
        CASE
            WHEN MOD(dp.user_number + EXTRACT(DOY FROM dp.work_day)::INTEGER, 2) = 0
                THEN 'onsite' ELSE 'remote'
        END AS work_mode
    FROM daily_profiles dp
),
new_sessions AS (
    SELECT
        u.id_user,
        ps.session_start,
        ps.session_end,
        ps.session_cancel,
        ps.work_mode
    FROM planned_sessions ps
    JOIN public.users u ON u.email = ps.email
    WHERE NOT EXISTS (
        SELECT 1 FROM public.work_session ws
        WHERE ws.id_user = u.id_user
          AND ws.start_at = ps.session_start
    )
)
INSERT INTO public.work_session (work_mode, start_at, end_at, cancel_at, creat_at, id_user)
SELECT work_mode, session_start, session_end, session_cancel, session_start, id_user
FROM new_sessions;

COMMIT;
