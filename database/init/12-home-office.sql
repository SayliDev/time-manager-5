BEGIN;

-- Keep in sync with migrations/003-home-office.sql for fresh installations.
-- home_office: Y or N. day_week: number of home-office days per week.
ALTER TABLE public.contract
    ADD COLUMN IF NOT EXISTS home_office VARCHAR(1) NOT NULL DEFAULT 'N'
    CHECK (home_office IN ('Y', 'N'));

ALTER TABLE public.contract
    ADD COLUMN IF NOT EXISTS day_week INTEGER NOT NULL DEFAULT 0
    CHECK (day_week >= 0 AND day_week <= 7);

COMMENT ON COLUMN public.contract.home_office IS
    'Télétravail prévu au contrat : Y ou N.';

COMMENT ON COLUMN public.contract.day_week IS
    'Nombre de jours de télétravail par semaine (0 à 7).';

-- Scheduled home-office periods, same shape as leave_absence.
CREATE TABLE IF NOT EXISTS public.leave_home_office (
    id_leave INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_user INTEGER NOT NULL REFERENCES public.users(id_user),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    validated_by INTEGER REFERENCES public.users(id_user) ON DELETE SET NULL,
    validate_date TIMESTAMPTZ,
    CHECK (end_date >= start_date),
    CHECK (start_date = end_date)
);

COMMENT ON COLUMN public.leave_home_office.validated_by IS
    'Manager qui a validé ce jour de télétravail.';
COMMENT ON COLUMN public.leave_home_office.validate_date IS
    'Date de validation du jour de télétravail.';

COMMIT;
