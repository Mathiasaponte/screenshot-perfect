DROP FUNCTION public.record_inventory_movement(uuid,text,uuid,uuid,text);

CREATE OR REPLACE FUNCTION public.reserve_plate_lot(_start_code text, _quantity integer)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE first_code text; first_number integer; last_number integer; lot_id uuid;
BEGIN
 IF NOT public.is_internal() THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 IF _quantity IS NULL OR _quantity NOT BETWEEN 1 AND 5000 THEN RAISE EXCEPTION 'La cantidad debe estar entre 1 y 5000'; END IF;
 first_code := public.normalize_physical_code(_start_code);
 first_number := first_code::integer;
 last_number := first_number + _quantity - 1;
 IF last_number>9999999 THEN RAISE EXCEPTION 'El lote supera el código máximo 9999999'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('nomaa_physical_plate_codes'));
 IF EXISTS(SELECT 1 FROM generate_series(first_number,last_number) n JOIN public.devices d ON d.physical_code=public.normalize_physical_code(n::text)) THEN RAISE EXCEPTION 'El rango contiene códigos ya registrados'; END IF;
 INSERT INTO public.plate_lots(first_code,last_code,quantity,created_by) VALUES(first_code,public.normalize_physical_code(last_number::text),_quantity,auth.uid()) RETURNING id INTO lot_id;
 INSERT INTO public.devices(physical_code,lot_id,device_type)
 SELECT public.normalize_physical_code(n::text),lot_id,'NFC + QR' FROM generate_series(first_number,last_number) n;
 RETURN lot_id;
END
$function$;