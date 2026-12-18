BEGIN;

-- Preserve teams with existing case/space-only name collisions by giving
-- each later row a department and ID suffix before enforcing uniqueness.
WITH ranked_teams AS (
    SELECT
        team_row.id_team,
        team_row.name,
        department_row.name AS department_name,
        row_number() OVER (
            PARTITION BY lower(btrim(team_row.name))
            ORDER BY team_row.id_team
        ) AS duplicate_position
    FROM public.team AS team_row
    LEFT JOIN public.departement AS department_row
        ON department_row.id_departement = team_row.id_departement
), renamed_teams AS (
    SELECT
        id_team,
        name,
        ' - ' || left(coalesce(department_name, 'équipe'), 30)
            || ' (#' || id_team || ')' AS suffix
    FROM ranked_teams
    WHERE duplicate_position > 1
)
UPDATE public.team AS team_row
SET name = left(renamed_teams.name, 50 - length(renamed_teams.suffix))
    || renamed_teams.suffix
FROM renamed_teams
WHERE team_row.id_team = renamed_teams.id_team;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint constraint_row
        WHERE constraint_row.conrelid = 'public.team'::regclass
          AND constraint_row.contype = 'u'
          AND cardinality(constraint_row.conkey) = 1
          AND constraint_row.conkey @> ARRAY[(
              SELECT attribute_row.attnum
              FROM pg_attribute attribute_row
              WHERE attribute_row.attrelid = 'public.team'::regclass
                AND attribute_row.attname = 'name'
                AND NOT attribute_row.attisdropped
          )]::smallint[]
    ) THEN
        ALTER TABLE public.team
            ADD CONSTRAINT team_name_unique UNIQUE (name);
    END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS team_name_normalized_unique_idx
    ON public.team (lower(btrim(name)));

COMMIT;
