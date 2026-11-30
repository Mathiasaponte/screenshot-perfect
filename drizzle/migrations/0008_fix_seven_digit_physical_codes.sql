CREATE OR REPLACE FUNCTION public.normalize_physical_code(raw text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = 'public'
AS $function$
DECLARE n integer;
BEGIN
 IF raw IS NULL OR raw !~ '^[0-9]{1,7}$' THEN RAISE EXCEPTION 'El código debe contener entre 1 y 7 dígitos'; END IF;
 n := raw::integer;
 IF n < 1 OR n > 9999999 THEN RAISE EXCEPTION 'El código debe estar entre 000001 y 9999999'; END IF;
 IF n >= 1000000 THEN RETURN n::text; END IF;
 RETURN lpad(n::text, 6, '0');
END
$function$;