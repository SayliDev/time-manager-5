BEGIN;

ALTER TABLE public.team
    ADD COLUMN IF NOT EXISTS archived_at DATE,
    DROP CONSTRAINT IF EXISTS team_name_key,
    DROP CONSTRAINT IF EXISTS team_name_unique;

DROP INDEX IF EXISTS public.team_name_normalized_unique_idx;
CREATE UNIQUE INDEX team_name_normalized_unique_idx
    ON public.team (lower(btrim(name)))
    WHERE archived_at IS NULL;

COMMIT;
