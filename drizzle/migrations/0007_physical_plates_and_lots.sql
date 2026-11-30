CREATE SEQUENCE public.plate_lot_number;

CREATE TABLE public.plate_lots (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 code text NOT NULL UNIQUE DEFAULT ('LOTE-' || lpad(nextval('public.plate_lot_number')::text, 3, '0')),
 first_code text NOT NULL,
 last_code text NOT NULL,
 quantity integer NOT NULL,
 created_by uuid,
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT plate_lot_quantity CHECK (quantity BETWEEN 1 AND 5000),
 CONSTRAINT plate_lot_first_code CHECK (first_code ~ '^[0-9]{6,7}$' AND first_code::integer BETWEEN 1 AND 9999999),
 CONSTRAINT plate_lot_last_code CHECK (last_code ~ '^[0-9]{6,7}$' AND last_code::integer BETWEEN 1 AND 9999999),
 CONSTRAINT plate_lot_range CHECK (last_code::integer - first_code::integer + 1 = quantity)
);
GRANT SELECT ON public.plate_lots TO authenticated;
GRANT ALL ON public.plate_lots TO service_role;
ALTER TABLE public.plate_lots ENABLE ROW LEVEL SECURITY;
CREATE POLICY plate_lots_read ON public.plate_lots FOR SELECT TO authenticated USING (public.is_internal());

ALTER TABLE public.devices
 ADD COLUMN physical_code text,
 ADD COLUMN lot_id uuid REFERENCES public.plate_lots(id),
 ADD COLUMN received_at timestamptz,
 ADD COLUMN retired_at timestamptz;
CREATE UNIQUE INDEX devices_physical_code_unique ON public.devices(physical_code) WHERE physical_code IS NOT NULL;
CREATE INDEX devices_lot ON public.devices(lot_id, physical_code);
ALTER TABLE public.devices ADD CONSTRAINT devices_physical_code_format CHECK (
 physical_code IS NULL OR (
  physical_code ~ '^[0-9]{6,7}$'
  AND physical_code::integer BETWEEN 1 AND 9999999
  AND (length(physical_code) = 6 OR physical_code !~ '^0')
 )
) NOT VALID;
UPDATE public.devices SET retired_at = COALESCE(installed_at, created_at) WHERE status = 'desactivado' AND retired_at IS NULL;

ALTER TABLE public.device_events
 ADD COLUMN physical_code text,
 ADD COLUMN business_id uuid,
 ADD COLUMN branch_id uuid,
 ADD COLUMN destination_url text,
 ADD COLUMN access_type text NOT NULL DEFAULT 'general',
 ADD COLUMN user_agent text NOT NULL DEFAULT '';
ALTER TABLE public.device_events ADD CONSTRAINT device_events_access_type CHECK (access_type IN ('general','qr','nfc'));
ALTER TABLE public.device_events ADD CONSTRAINT device_events_user_agent_length CHECK (length(user_agent) <= 500);
CREATE INDEX events_business_time ON public.device_events(business_id, occurred_at DESC) WHERE business_id IS NOT NULL;
CREATE INDEX events_branch_time ON public.device_events(branch_id, occurred_at DESC) WHERE branch_id IS NOT NULL;
CREATE INDEX events_physical_time ON public.device_events(physical_code, occurred_at DESC) WHERE physical_code IS NOT NULL;
UPDATE public.device_events e SET business_id = d.business_id, branch_id = d.branch_id, physical_code = d.physical_code FROM public.devices d WHERE d.id = e.device_id;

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
 RETURN lpad(n::text, 6, '0');
END
$function$;

CREATE OR REPLACE FUNCTION public.validate_device()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = 'public'
AS $function$
BEGIN
 IF TG_OP='UPDATE' AND (NEW.public_code<>OLD.public_code OR NEW.internal_code<>OLD.internal_code) THEN RAISE EXCEPTION 'Los identificadores son permanentes'; END IF;
 IF TG_OP='UPDATE' AND OLD.physical_code IS NOT NULL AND NEW.physical_code IS DISTINCT FROM OLD.physical_code THEN RAISE EXCEPTION 'El código físico es permanente'; END IF;
 IF TG_OP='UPDATE' AND OLD.lot_id IS NOT NULL AND NEW.lot_id IS DISTINCT FROM OLD.lot_id THEN RAISE EXCEPTION 'El lote de fabricación es permanente'; END IF;
 IF TG_OP='UPDATE' AND OLD.received_at IS NOT NULL AND NEW.received_at IS DISTINCT FROM OLD.received_at THEN RAISE EXCEPTION 'La fecha de recepción no puede modificarse'; END IF;
 IF TG_OP='UPDATE' AND OLD.retired_at IS NOT NULL AND NEW.retired_at IS DISTINCT FROM OLD.retired_at THEN RAISE EXCEPTION 'Una placa dada de baja no puede reactivarse'; END IF;
 IF TG_OP='UPDATE' AND NEW.retired_at IS DISTINCT FROM OLD.retired_at AND COALESCE(current_setting('app.explicit_movement',true),'')<>'1' THEN RAISE EXCEPTION 'La baja solo puede registrarse desde Inventario'; END IF;
 IF TG_OP='INSERT' AND NEW.physical_code IS NULL THEN RAISE EXCEPTION 'Toda placa nueva necesita un código físico'; END IF;
 IF NEW.physical_code IS NOT NULL AND NEW.physical_code<>public.normalize_physical_code(NEW.physical_code) THEN RAISE EXCEPTION 'Usa el código físico con sus ceros iniciales'; END IF;
 IF TG_OP='INSERT' AND NEW.status<>'disponible' THEN RAISE EXCEPTION 'Los dispositivos nuevos ingresan como disponibles'; END IF;
 IF TG_OP='INSERT' AND NEW.retired_at IS NOT NULL THEN RAISE EXCEPTION 'Una placa nueva no puede estar dada de baja'; END IF;
 IF NEW.status='activo' AND NEW.business_id IS NULL THEN RAISE EXCEPTION 'Un dispositivo activo debe estar asignado a un establecimiento'; END IF;
 IF NEW.branch_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.branches WHERE id=NEW.branch_id AND business_id=NEW.business_id) THEN RAISE EXCEPTION 'La sucursal no pertenece al establecimiento'; END IF;
 RETURN NEW;
END
$function$;

CREATE OR REPLACE FUNCTION public.validate_device_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = 'public'
AS $function$
BEGIN
 IF NEW.status IS DISTINCT FROM OLD.status THEN
  IF COALESCE(current_setting('app.explicit_movement', true),'') <> '1' THEN RAISE EXCEPTION 'El estado solo puede cambiarse registrando un movimiento de inventario'; END IF;
  IF OLD.retired_at IS NOT NULL THEN RAISE EXCEPTION 'Una placa dada de baja no puede reactivarse'; END IF;
  IF OLD.status='desactivado' AND NEW.status NOT IN ('disponible','activo') THEN RAISE EXCEPTION 'Una placa inactiva solo puede volver a almacén o activarse'; END IF;
 END IF;
 RETURN NEW;
END
$function$;

CREATE OR REPLACE FUNCTION public.track_device()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE mv text;
BEGIN
 IF current_setting('app.explicit_movement', true) = '1' THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' THEN
  INSERT INTO public.inventory_movements(device_id,movement_type,notes,created_by) VALUES(NEW.id,'entrada',CASE WHEN NEW.received_at IS NULL THEN 'Código reservado para fabricación' ELSE 'Placa registrada como recibida' END,auth.uid());
 ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
  mv := CASE WHEN OLD.status='desactivado' AND NEW.status='disponible' THEN 'entrada' WHEN NEW.status='activo' THEN 'instalacion' WHEN NEW.status='mantenimiento' THEN 'mantenimiento' WHEN NEW.status='disponible' THEN 'devolucion' WHEN NEW.status='desactivado' THEN 'salida' END;
  INSERT INTO public.inventory_movements(device_id,movement_type,notes,created_by) VALUES(NEW.id,mv,OLD.status||' → '||NEW.status||' (editor)',auth.uid());
 END IF;
 RETURN NEW;
END
$function$;

CREATE OR REPLACE FUNCTION public.record_inventory_movement(_device_id uuid, _movement text, _business_id uuid DEFAULT NULL::uuid, _branch_id uuid DEFAULT NULL::uuid, _notes text DEFAULT ''::text, _retire boolean DEFAULT true)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE d public.devices%ROWTYPE; mid uuid; prev text;
BEGIN
 IF NOT public.is_internal() THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 IF length(COALESCE(_notes,''))>500 THEN RAISE EXCEPTION 'Notas demasiado largas'; END IF;
 SELECT * INTO d FROM public.devices WHERE id=_device_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'El dispositivo no existe'; END IF;
 prev := d.status;
 PERFORM set_config('app.explicit_movement','1',true);
 CASE _movement
 WHEN 'entrada' THEN
  IF d.status<>'desactivado' THEN RAISE EXCEPTION 'Solo una placa inactiva puede volver a entrar al almacén'; END IF;
  IF d.retired_at IS NOT NULL THEN RAISE EXCEPTION 'Una placa dada de baja no puede reactivarse'; END IF;
  UPDATE public.devices SET status='disponible',business_id=NULL,branch_id=NULL,installed_at=NULL,installation_location='' WHERE id=d.id;
 WHEN 'salida' THEN
  IF d.retired_at IS NOT NULL THEN RAISE EXCEPTION 'La placa ya está dada de baja'; END IF;
  IF d.status='desactivado' AND NOT _retire THEN RAISE EXCEPTION 'La placa ya está inactiva'; END IF;
  UPDATE public.devices SET status='desactivado',retired_at=CASE WHEN _retire THEN now() ELSE NULL END WHERE id=d.id;
 WHEN 'asignacion' THEN
  IF d.status<>'disponible' THEN RAISE EXCEPTION 'Solo se pueden asignar dispositivos disponibles'; END IF;
  IF _business_id IS NULL THEN RAISE EXCEPTION 'Selecciona un establecimiento'; END IF;
  UPDATE public.devices SET business_id=_business_id,branch_id=_branch_id WHERE id=d.id;
 WHEN 'instalacion' THEN
  IF d.status NOT IN ('disponible','mantenimiento','desactivado') THEN RAISE EXCEPTION 'El dispositivo no puede instalarse en su estado actual'; END IF;
  IF d.retired_at IS NOT NULL THEN RAISE EXCEPTION 'Una placa dada de baja no puede reactivarse'; END IF;
  IF COALESCE(_business_id,d.business_id) IS NULL THEN RAISE EXCEPTION 'Asigna un establecimiento antes de instalar'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.destinations WHERE device_id=d.id AND is_active AND destination_url ~ '^https?://') THEN RAISE EXCEPTION 'Configura un destino activo antes de activar la placa'; END IF;
  UPDATE public.devices SET status='activo',business_id=COALESCE(_business_id,d.business_id),branch_id=CASE WHEN _business_id IS NULL THEN d.branch_id ELSE _branch_id END,installed_at=now() WHERE id=d.id;
 WHEN 'devolucion' THEN
  IF d.status='desactivado' THEN RAISE EXCEPTION 'El dispositivo está inactivo o dado de baja'; END IF;
  IF d.status='disponible' AND d.business_id IS NULL THEN RAISE EXCEPTION 'El dispositivo ya está en almacén'; END IF;
  UPDATE public.devices SET status='disponible',business_id=NULL,branch_id=NULL,installed_at=NULL,installation_location='' WHERE id=d.id;
 WHEN 'mantenimiento' THEN
  IF d.status NOT IN ('activo','disponible') THEN RAISE EXCEPTION 'El dispositivo no puede pasar a mantenimiento en su estado actual'; END IF;
  UPDATE public.devices SET status='mantenimiento' WHERE id=d.id;
 ELSE RAISE EXCEPTION 'Movimiento no válido';
 END CASE;
 PERFORM set_config('app.explicit_movement','',true);
 INSERT INTO public.inventory_movements(device_id,movement_type,notes,created_by) VALUES(d.id,_movement,COALESCE(NULLIF(trim(_notes),''),prev||' → '||(SELECT status FROM public.devices WHERE id=d.id)||CASE WHEN _movement='salida' THEN CASE WHEN _retire THEN ' (baja definitiva)' ELSE ' (inactivación temporal)' END ELSE '' END),auth.uid()) RETURNING id INTO mid;
 RETURN mid;
END
$function$;

CREATE OR REPLACE FUNCTION public.import_plates(_codes text[], _lot_id uuid DEFAULT NULL::uuid, _received boolean DEFAULT true)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE normalized text[]; l public.plate_lots%ROWTYPE;
BEGIN
 IF NOT public.is_internal() THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 IF _codes IS NULL OR cardinality(_codes)=0 THEN RAISE EXCEPTION 'El archivo no contiene códigos'; END IF;
 IF cardinality(_codes)>5000 THEN RAISE EXCEPTION 'Máximo 5000 placas por importación'; END IF;
 SELECT array_agg(public.normalize_physical_code(code) ORDER BY ord) INTO normalized FROM unnest(_codes) WITH ORDINALITY AS x(code,ord);
 IF (SELECT count(DISTINCT code) FROM unnest(normalized) code)<>cardinality(normalized) THEN RAISE EXCEPTION 'El archivo contiene códigos duplicados'; END IF;
 IF EXISTS(SELECT 1 FROM public.devices WHERE physical_code=ANY(normalized)) THEN RAISE EXCEPTION 'Uno o más códigos ya están registrados; no se sobrescribió ninguna placa'; END IF;
 IF _lot_id IS NOT NULL THEN
  SELECT * INTO l FROM public.plate_lots WHERE id=_lot_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'El lote no existe'; END IF;
  IF EXISTS(SELECT 1 FROM unnest(normalized) code WHERE code::integer<l.first_code::integer OR code::integer>l.last_code::integer) THEN RAISE EXCEPTION 'Hay códigos fuera del rango del lote'; END IF;
 END IF;
 INSERT INTO public.devices(physical_code,lot_id,device_type,received_at)
 SELECT code,_lot_id,'NFC + QR',CASE WHEN _received THEN now() ELSE NULL END FROM unnest(normalized) code;
 RETURN jsonb_build_object('count',cardinality(normalized),'codes',to_jsonb(normalized));
END
$function$;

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
 IF EXISTS(SELECT 1 FROM generate_series(first_number,last_number) n JOIN public.devices d ON d.physical_code=lpad(n::text,6,'0')) THEN RAISE EXCEPTION 'El rango contiene códigos ya registrados'; END IF;
 INSERT INTO public.plate_lots(first_code,last_code,quantity,created_by) VALUES(first_code,lpad(last_number::text,6,'0'),_quantity,auth.uid()) RETURNING id INTO lot_id;
 INSERT INTO public.devices(physical_code,lot_id,device_type)
 SELECT lpad(n::text,6,'0'),lot_id,'NFC + QR' FROM generate_series(first_number,last_number) n;
 RETURN lot_id;
END
$function$;

CREATE OR REPLACE FUNCTION public.register_plate(_physical_code text, _lot_id uuid DEFAULT NULL::uuid, _received boolean DEFAULT true)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE result uuid;
BEGIN
 PERFORM public.import_plates(ARRAY[_physical_code],_lot_id,_received);
 SELECT id INTO result FROM public.devices WHERE physical_code=public.normalize_physical_code(_physical_code);
 RETURN result;
END
$function$;

CREATE OR REPLACE FUNCTION public.mark_plate_received(_device_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
BEGIN
 IF NOT public.is_internal() THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 UPDATE public.devices SET received_at=COALESCE(received_at,now()) WHERE id=_device_id AND retired_at IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'La placa no existe o está dada de baja'; END IF;
END
$function$;

REVOKE ALL ON FUNCTION public.normalize_physical_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.normalize_physical_code(text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.import_plates(text[],uuid,boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reserve_plate_lot(text,integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.register_plate(text,uuid,boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_plate_received(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_plates(text[],uuid,boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reserve_plate_lot(text,integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.register_plate(text,uuid,boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.mark_plate_received(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.record_inventory_movement(uuid,text,uuid,uuid,text,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_inventory_movement(uuid,text,uuid,uuid,text,boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.dashboard_summary(days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = 'public'
AS $function$
BEGIN
 IF NOT public.is_internal() THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 RETURN jsonb_build_object(
 'businesses',(SELECT count(*) FROM public.businesses),
 'branches',(SELECT count(*) FROM public.branches),
 'devices',(SELECT count(*) FROM public.devices),
 'active',(SELECT count(*) FROM public.devices WHERE status='activo'),
 'available',(SELECT count(*) FROM public.devices WHERE status='disponible'),
 'maintenance',(SELECT count(*) FROM public.devices WHERE status='mantenimiento'),
 'inactive',(SELECT count(*) FROM public.devices WHERE status='desactivado' AND retired_at IS NULL),
 'retired',(SELECT count(*) FROM public.devices WHERE retired_at IS NOT NULL),
 'pending',(SELECT count(*) FROM public.devices d WHERE d.status='disponible' AND d.received_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.destinations x WHERE x.device_id=d.id AND x.is_active)),
 'no_activity',(SELECT count(*) FROM public.devices d WHERE NOT EXISTS(SELECT 1 FROM public.device_events e WHERE e.device_id=d.id AND e.event_type='redirect')),
 'redirects',(SELECT count(*) FROM public.device_events WHERE event_type='redirect'),
 'period_redirects',(SELECT count(*) FROM public.device_events WHERE event_type='redirect' AND occurred_at>=now()-make_interval(days=>least(greatest(days,1),365))),
 'week_redirects',(SELECT count(*) FROM public.device_events WHERE event_type='redirect' AND occurred_at>=now()-interval '7 days'),
 'month_redirects',(SELECT count(*) FROM public.device_events WHERE event_type='redirect' AND occurred_at>=now()-interval '30 days'),
 'daily',(SELECT COALESCE(jsonb_agg(x),'[]'::jsonb) FROM (SELECT d::date AS day,(SELECT count(*) FROM public.device_events e WHERE event_type='redirect' AND e.occurred_at>=d AND e.occurred_at<d+interval '1 day') AS total FROM generate_series(current_date-(least(greatest(days,1),365)-1),current_date,interval '1 day') d) x),
 'by_device',(SELECT COALESCE(jsonb_agg(x),'[]'::jsonb) FROM (SELECT COALESCE(d.physical_code,d.internal_code) AS internal_code,count(*) AS total FROM public.device_events e JOIN public.devices d ON d.id=e.device_id WHERE e.event_type='redirect' GROUP BY COALESCE(d.physical_code,d.internal_code) ORDER BY total DESC LIMIT 20)x),
 'by_business',(SELECT COALESCE(jsonb_agg(x),'[]'::jsonb) FROM (SELECT b.name,count(*) AS total FROM public.device_events e JOIN public.devices d ON d.id=e.device_id JOIN public.businesses b ON b.id=d.business_id WHERE e.event_type='redirect' GROUP BY b.name ORDER BY total DESC LIMIT 20)x),
 'by_branch',(SELECT COALESCE(jsonb_agg(x),'[]'::jsonb) FROM (SELECT br.name,count(*) AS total FROM public.device_events e JOIN public.devices d ON d.id=e.device_id JOIN public.branches br ON br.id=d.branch_id WHERE e.event_type='redirect' GROUP BY br.name ORDER BY total DESC LIMIT 20)x),
 'by_lot',(SELECT COALESCE(jsonb_agg(x),'[]'::jsonb) FROM (SELECT COALESCE(l.code,'Sin lote') AS name,count(*) AS total FROM public.device_events e JOIN public.devices d ON d.id=e.device_id LEFT JOIN public.plate_lots l ON l.id=d.lot_id WHERE e.event_type='redirect' GROUP BY COALESCE(l.code,'Sin lote') ORDER BY total DESC LIMIT 20)x)
 );
END
$function$;

COMMENT ON COLUMN public.devices.physical_code IS 'Código físico permanente impreso en QR/NFC; string consecutivo de 000001 a 9999999.';
COMMENT ON COLUMN public.devices.retired_at IS 'Fecha de baja definitiva; distingue la baja de una inactivación temporal.';