BEGIN;

-- Yearly holiday entitlement used by the dashboard and the Absences page.
-- Existing contracts receive 35 days.
ALTER TABLE public.contract
    ADD COLUMN IF NOT EXISTS holiday_by_year INTEGER NOT NULL DEFAULT 35
    CHECK (holiday_by_year >= 0);

COMMENT ON COLUMN public.contract.holiday_by_year IS
    'Nombre de jours de congés par année civile, 35 par défaut.';

-- Booked holiday periods, same shape as leave_absence.
CREATE TABLE IF NOT EXISTS public.holiday (
    id_holiday INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_user INTEGER NOT NULL REFERENCES public.users(id_user),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    validated_by INTEGER REFERENCES public.users(id_user) ON DELETE SET NULL,
    validate_date TIMESTAMPTZ,
    CHECK (end_date >= start_date)
);

COMMIT;
