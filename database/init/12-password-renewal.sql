BEGIN;

-- Keep in sync with migrations/003-password-renewal.sql for fresh installations.
CREATE TABLE IF NOT EXISTS public.app_setting (
    id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    password_renewal_months INTEGER NOT NULL DEFAULT 6
        CHECK (password_renewal_months BETWEEN 1 AND 60)
);

INSERT INTO public.app_setting (id, password_renewal_months)
VALUES (1, 6)
ON CONFLICT (id) DO NOTHING;

COMMIT;
