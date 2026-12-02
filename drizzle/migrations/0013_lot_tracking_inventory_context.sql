ALTER TABLE public.plate_lots ADD COLUMN supplier text NOT NULL DEFAULT '', ADD COLUMN cost_total numeric(14,2), ADD COLUMN cost_unit numeric GENERATED ALWAYS AS (cost_total / NULLIF(quantity,0)) STORED, ADD COLUMN ordered_on date, ADD COLUMN production_due_on date, ADD COLUMN shipped_on date, ADD COLUMN received_on date, ADD COLUMN status text NOT NULL DEFAULT 'reservado', ADD COLUMN notes text NOT NULL DEFAULT '', ADD COLUMN documentation jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.inventory_movements ADD COLUMN previous_status text, ADD COLUMN new_status text, ADD COLUMN operator_name text;
ALTER TABLE public.devices ADD COLUMN last_movement text;
UPDATE public.devices d SET last_movement=x.movement_type FROM (SELECT DISTINCT ON(device_id) device_id,movement_type FROM public.inventory_movements ORDER BY device_id,created_at DESC,id DESC) x WHERE d.id=x.device_id;
COMMENT ON COLUMN public.inventory_movements.previous_status IS 'Captured for new movements only; older unknown states remain null.';
CREATE OR REPLACE FUNCTION public.guard_lot_metadata() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE states text[]:=ARRAY['reservado','pedido','produccion','enviado','recibido_parcial','recibido_completo','cerrado']; received integer;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (NEW.code,NEW.first_code,NEW.last_code,NEW.quantity,NEW.created_by,NEW.created_at) IS DISTINCT FROM (OLD.code,OLD.first_code,OLD.last_code,OLD.quantity,OLD.created_by,OLD.created_at) THEN RAISE EXCEPTION 'La identidad y el rango del lote son permanentes'; END IF;
  IF COALESCE(current_setting('app.lot_write',true),'')<>'1' THEN RAISE EXCEPTION 'Usa la gestión autorizada de lotes'; END IF;
  IF array_position(states,NEW.status)<array_position(states,OLD.status) THEN RAISE EXCEPTION 'El estado del lote no puede retroceder'; END IF;
 END IF;
 IF NEW.status<>ALL(states) OR NEW.cost_total<0 OR length(NEW.supplier)>150 OR length(NEW.notes)>2000 THEN RAISE EXCEPTION 'Datos del lote no válidos'; END IF;
 IF jsonb_typeof(NEW.documentation)<>'array' OR jsonb_array_length(NEW.documentation)>20 THEN RAISE EXCEPTION 'La documentación debe contener hasta 20 enlaces'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(NEW.documentation) x WHERE jsonb_typeof(x)<>'string' OR length(x#>>'{}')>2048 OR (x#>>'{}')!~'^https?://[^[:space:]]+$' OR (x#>>'{}')~'^https?://[^/]*@') THEN RAISE EXCEPTION 'Enlaces de documentación no válidos'; END IF;
 IF NEW.status IN ('recibido_parcial','recibido_completo','cerrado') THEN
  SELECT count(*) INTO received FROM public.devices WHERE lot_id=NEW.id AND received_at IS NOT NULL;
  IF (NEW.status='recibido_parcial' AND (received=0 OR received>=NEW.quantity)) OR (NEW.status IN ('recibido_completo','cerrado') AND received<>NEW.quantity) THEN RAISE EXCEPTION 'El estado debe coincidir con la recepción física de las placas'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER lot_metadata_guard BEFORE INSERT OR UPDATE ON public.plate_lots FOR EACH ROW EXECUTE FUNCTION public.guard_lot_metadata();
CREATE OR REPLACE FUNCTION public.save_lot_details(_lot_id uuid,_supplier text,_cost_total numeric,_ordered_on date,_production_due_on date,_shipped_on date,_status text,_notes text,_documentation jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.is_internal() THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 PERFORM set_config('app.lot_write','1',true);
 UPDATE public.plate_lots SET supplier=trim(COALESCE(_supplier,'')),cost_total=_cost_total,ordered_on=_ordered_on,production_due_on=_production_due_on,shipped_on=_shipped_on,status=_status,notes=trim(COALESCE(_notes,'')),documentation=COALESCE(_documentation,'[]'::jsonb) WHERE id=_lot_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'El lote no existe'; END IF;
 PERFORM set_config('app.lot_write','',true);
 RETURN _lot_id;
END $$;
REVOKE ALL ON FUNCTION public.save_lot_details(uuid,text,numeric,date,date,date,text,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_lot_details(uuid,text,numeric,date,date,date,text,text,jsonb) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.sync_lot_receipt() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE l public.plate_lots%ROWTYPE; received integer; first_received date;
BEGIN
 IF NEW.lot_id IS NULL OR NEW.received_at IS NULL THEN RETURN NEW; END IF;
 SELECT * INTO l FROM public.plate_lots WHERE id=NEW.lot_id FOR UPDATE;
 IF NOT FOUND OR l.status='cerrado' THEN RETURN NEW; END IF;
 SELECT count(*),min(received_at AT TIME ZONE 'UTC')::date INTO received,first_received FROM public.devices WHERE lot_id=l.id AND received_at IS NOT NULL;
 PERFORM set_config('app.lot_write','1',true);
 UPDATE public.plate_lots SET status=CASE WHEN received=l.quantity THEN 'recibido_completo' ELSE 'recibido_parcial' END,received_on=COALESCE(received_on,first_received) WHERE id=l.id;
 PERFORM set_config('app.lot_write','',true);
 RETURN NEW;
END $$;
CREATE TRIGGER lot_receipt_sync AFTER INSERT OR UPDATE OF received_at ON public.devices FOR EACH ROW EXECUTE FUNCTION public.sync_lot_receipt();
CREATE OR REPLACE FUNCTION public.stamp_inventory_movement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 NEW.previous_status:=NULLIF(current_setting('app.previous_state',true),'');
 SELECT status INTO NEW.new_status FROM public.devices WHERE id=NEW.device_id;
 SELECT COALESCE(NULLIF(full_name,''),email) INTO NEW.operator_name FROM public.profiles WHERE id=NEW.created_by;
 NEW.operator_name:=COALESCE(NEW.operator_name,'Sistema');
 UPDATE public.devices SET last_movement=NEW.movement_type WHERE id=NEW.device_id;
 RETURN NEW;
END $$;
CREATE TRIGGER movement_context BEFORE INSERT ON public.inventory_movements FOR EACH ROW EXECUTE FUNCTION public.stamp_inventory_movement();
CREATE TRIGGER inventory_history_immutable BEFORE UPDATE OR DELETE ON public.inventory_movements FOR EACH ROW EXECUTE FUNCTION public.protect_operational_history();
CREATE OR REPLACE FUNCTION public.record_inventory_movement(_device_id uuid,_movement text,_business_id uuid DEFAULT NULL,_branch_id uuid DEFAULT NULL,_notes text DEFAULT '',_retire boolean DEFAULT true) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.devices%ROWTYPE; mid uuid; prev text;
BEGIN
 IF NOT public.is_internal() THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 IF length(COALESCE(_notes,''))>500 THEN RAISE EXCEPTION 'Notas demasiado largas'; END IF;
 SELECT * INTO d FROM public.devices WHERE id=_device_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'El dispositivo no existe'; END IF;
 IF d.retired_at IS NOT NULL AND (_movement<>'entrada' OR _retire OR NOT public.is_owner() OR trim(COALESCE(_notes,''))='') THEN RAISE EXCEPTION 'El reingreso de una baja definitiva requiere autorización especial del Owner y motivo'; END IF;
 prev:=d.status;
 PERFORM set_config('app.explicit_movement','1',true);
 PERFORM set_config('app.previous_state',prev,true);
 IF d.retired_at IS NOT NULL THEN PERFORM set_config('app.owner_reinstate','1',true); END IF;
 CASE _movement
 WHEN 'entrada' THEN
  IF d.status='disponible' AND d.received_at IS NULL THEN UPDATE public.devices SET received_at=now() WHERE id=d.id;
  ELSIF d.status='desactivado' THEN UPDATE public.devices SET status='disponible',retired_at=NULL,business_id=NULL,branch_id=NULL,installed_at=NULL,installation_location='' WHERE id=d.id;
  ELSE RAISE EXCEPTION 'Solo se recibe una placa pendiente o reingresa una placa inactiva'; END IF;
 WHEN 'salida' THEN
  IF d.status='desactivado' AND NOT _retire THEN RAISE EXCEPTION 'La placa ya está inactiva'; END IF;
  UPDATE public.devices SET status='desactivado',retired_at=CASE WHEN _retire THEN now() ELSE NULL END WHERE id=d.id;
 WHEN 'asignacion' THEN
  IF d.status<>'disponible' OR d.received_at IS NULL THEN RAISE EXCEPTION 'Solo se asignan placas disponibles y recibidas'; END IF;
  IF _business_id IS NULL THEN RAISE EXCEPTION 'Selecciona un establecimiento'; END IF;
  IF d.business_id IS NOT DISTINCT FROM _business_id AND d.branch_id IS NOT DISTINCT FROM _branch_id THEN RAISE EXCEPTION 'La placa ya tiene esa asignación'; END IF;
  UPDATE public.devices SET business_id=_business_id,branch_id=_branch_id WHERE id=d.id;
 WHEN 'instalacion' THEN
  IF d.status NOT IN ('disponible','mantenimiento','desactivado') OR d.received_at IS NULL THEN RAISE EXCEPTION 'La placa no puede instalarse en su estado actual'; END IF;
  IF COALESCE(_business_id,d.business_id) IS NULL THEN RAISE EXCEPTION 'Asigna un establecimiento antes de instalar'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.destinations WHERE device_id=d.id AND is_active AND destination_url~'^https?://') THEN RAISE EXCEPTION 'Configura un destino activo antes de activar la placa'; END IF;
  UPDATE public.devices SET status='activo',business_id=COALESCE(_business_id,d.business_id),branch_id=CASE WHEN _business_id IS NULL THEN d.branch_id ELSE _branch_id END,installed_at=now() WHERE id=d.id;
 WHEN 'devolucion' THEN
  IF d.status='desactivado' OR (d.status='disponible' AND d.business_id IS NULL) THEN RAISE EXCEPTION 'La placa no puede devolverse en su estado actual'; END IF;
  UPDATE public.devices SET status='disponible',business_id=NULL,branch_id=NULL,installed_at=NULL,installation_location='' WHERE id=d.id;
 WHEN 'mantenimiento' THEN
  IF d.status NOT IN ('activo','disponible') OR d.received_at IS NULL THEN RAISE EXCEPTION 'La placa no puede pasar a mantenimiento'; END IF;
  UPDATE public.devices SET status='mantenimiento' WHERE id=d.id;
 ELSE RAISE EXCEPTION 'Movimiento no válido';
 END CASE;
 INSERT INTO public.inventory_movements(device_id,movement_type,notes,created_by) VALUES(d.id,_movement,COALESCE(NULLIF(trim(_notes),''),prev||' → '||(SELECT status FROM public.devices WHERE id=d.id)),auth.uid()) RETURNING id INTO mid;
 PERFORM set_config('app.explicit_movement','',true); PERFORM set_config('app.previous_state','',true); PERFORM set_config('app.owner_reinstate','',true);
 RETURN mid;
END $$;
CREATE OR REPLACE FUNCTION public.mark_plate_received(_device_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.is_internal() THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.devices WHERE id=_device_id AND received_at IS NULL AND retired_at IS NULL) THEN RAISE EXCEPTION 'La placa ya fue recibida, está retirada o no existe'; END IF;
 PERFORM public.record_inventory_movement(_device_id,'entrada',NULL,NULL,'Recepción física de placa');
END $$;
DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef('public.validate_device()'::regprocedure) INTO definition;
 definition:=replace(definition,'IF TG_OP=''UPDATE'' AND OLD.retired_at IS NOT NULL AND NEW.retired_at IS DISTINCT FROM OLD.retired_at THEN','IF TG_OP=''UPDATE'' AND OLD.retired_at IS NOT NULL AND NEW.retired_at IS DISTINCT FROM OLD.retired_at AND NOT (COALESCE(current_setting(''app.owner_reinstate'',true),'''')=''1'' AND public.is_owner() AND NEW.retired_at IS NULL AND NEW.status=''disponible'') THEN');
 EXECUTE definition;
 SELECT pg_get_functiondef('public.validate_device_transition()'::regprocedure) INTO definition;
 definition:=replace(definition,'IF OLD.retired_at IS NOT NULL THEN','IF OLD.retired_at IS NOT NULL AND NOT (COALESCE(current_setting(''app.owner_reinstate'',true),'''')=''1'' AND public.is_owner() AND NEW.retired_at IS NULL AND NEW.status=''disponible'') THEN');
 EXECUTE definition;
END $$;
REVOKE ALL ON FUNCTION public.guard_lot_metadata(),public.sync_lot_receipt(),public.stamp_inventory_movement() FROM PUBLIC,anon,authenticated;