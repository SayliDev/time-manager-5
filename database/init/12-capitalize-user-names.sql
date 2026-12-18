BEGIN;

UPDATE public.users
SET first_name = upper(left(btrim(first_name), 1)) || substring(btrim(first_name) FROM 2),
    last_name = upper(left(btrim(last_name), 1)) || substring(btrim(last_name) FROM 2)
WHERE first_name IS DISTINCT FROM upper(left(btrim(first_name), 1)) || substring(btrim(first_name) FROM 2)
   OR last_name IS DISTINCT FROM upper(left(btrim(last_name), 1)) || substring(btrim(last_name) FROM 2);

CREATE OR REPLACE FUNCTION public.capitalize_user_name_initials()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.first_name := upper(left(btrim(NEW.first_name), 1))
        || substring(btrim(NEW.first_name) FROM 2);
    NEW.last_name := upper(left(btrim(NEW.last_name), 1))
        || substring(btrim(NEW.last_name) FROM 2);
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_capitalize_user_name_initials ON public.users;
CREATE TRIGGER trg_capitalize_user_name_initials
BEFORE INSERT OR UPDATE OF first_name, last_name ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.capitalize_user_name_initials();

COMMIT;
