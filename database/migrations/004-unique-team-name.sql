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

ALTER TABLE public.team
    DROP CONSTRAINT IF EXISTS team_name_key,
    DROP CONSTRAINT IF EXISTS team_name_unique;

CREATE UNIQUE INDEX IF NOT EXISTS team_name_normalized_unique_idx
    ON public.team (lower(btrim(name)));

COMMIT;
