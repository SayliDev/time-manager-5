BEGIN;

-- Manager validation. Home office is one row per day; a holiday row is one
-- continuous range. NULL validated_by means the request is still pending.
ALTER TABLE public.leave_home_office
    ADD COLUMN IF NOT EXISTS validated_by INTEGER
        REFERENCES public.users(id_user) ON DELETE SET NULL;

ALTER TABLE public.leave_home_office
    ADD COLUMN IF NOT EXISTS validate_date TIMESTAMPTZ;

ALTER TABLE public.holiday
    ADD COLUMN IF NOT EXISTS validated_by INTEGER
        REFERENCES public.users(id_user) ON DELETE SET NULL;

ALTER TABLE public.holiday
    ADD COLUMN IF NOT EXISTS validate_date TIMESTAMPTZ;

COMMENT ON COLUMN public.leave_home_office.validated_by IS
    'Manager qui a validé ce jour de télétravail.';
COMMENT ON COLUMN public.leave_home_office.validate_date IS
    'Date de validation du jour de télétravail.';
COMMENT ON COLUMN public.holiday.validated_by IS
    'Manager qui a validé cette période de congés.';
COMMENT ON COLUMN public.holiday.validate_date IS
    'Date de validation de la période de congés.';

-- A home-office validation applies to one day, so split any existing range.
INSERT INTO public.leave_home_office (
    id_user, start_date, end_date, validated_by, validate_date
)
SELECT
    id_user,
    d::date,
    d::date,
    validated_by,
    validate_date
FROM public.leave_home_office
CROSS JOIN LATERAL generate_series(start_date, end_date, INTERVAL '1 day') AS d
WHERE start_date <> end_date
  AND EXTRACT(ISODOW FROM d) < 6;

DELETE FROM public.leave_home_office
WHERE start_date <> end_date;

ALTER TABLE public.leave_home_office
    DROP CONSTRAINT IF EXISTS leave_home_office_one_day;

ALTER TABLE public.leave_home_office
    ADD CONSTRAINT leave_home_office_one_day CHECK (start_date = end_date);

COMMIT;
