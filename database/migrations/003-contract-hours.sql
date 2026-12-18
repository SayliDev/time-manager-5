BEGIN;

-- Upgrade existing databases without losing the hours formerly stored on users.
ALTER TABLE public.contract ADD COLUMN IF NOT EXISTS weekly_hours NUMERIC(6,2)
    NOT NULL DEFAULT 35 CHECK (weekly_hours > 0);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'contract_hours'
    ) THEN
        EXECUTE $copy$
            UPDATE public.contract c SET weekly_hours = u.contract_hours
            FROM public.users u
            WHERE c.id_user = u.id_user AND u.contract_hours IS NOT NULL
              AND c.id_contract = (
                  SELECT active.id_contract FROM public.contract active
                  WHERE active.id_user = u.id_user AND active.start_date <= CURRENT_DATE
                    AND (active.end_date IS NULL OR active.end_date >= CURRENT_DATE)
                  ORDER BY active.start_date DESC, active.id_contract DESC LIMIT 1
              )
        $copy$;
        EXECUTE $copy$
            INSERT INTO public.contract (id_user, start_date, weekly_hours)
            SELECT u.id_user, CURRENT_DATE, COALESCE(u.contract_hours, 35)
            FROM public.users u
            WHERE NOT EXISTS (
                SELECT 1 FROM public.contract c WHERE c.id_user = u.id_user
                  AND c.start_date <= CURRENT_DATE
                  AND (c.end_date IS NULL OR c.end_date >= CURRENT_DATE)
            )
        $copy$;
        ALTER TABLE public.users DROP COLUMN contract_hours;
    END IF;
END $$;

COMMIT;
