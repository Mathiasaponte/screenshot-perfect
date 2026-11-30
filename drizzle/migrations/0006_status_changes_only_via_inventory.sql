CREATE OR REPLACE FUNCTION public.validate_device_transition() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.status IS DISTINCT FROM OLD.status THEN
  IF COALESCE(current_setting('app.explicit_movement', true),'') <> '1' THEN
   RAISE EXCEPTION 'El estado solo puede cambiarse registrando un movimiento de inventario';
  END IF;
  IF OLD.status='desactivado' AND NEW.status<>'disponible' THEN
   RAISE EXCEPTION 'Un dispositivo dado de baja debe registrar una entrada al almacén antes de volver a operar';
  END IF;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS device_transition ON public.devices;
CREATE TRIGGER device_transition BEFORE UPDATE ON public.devices FOR EACH ROW EXECUTE FUNCTION public.validate_device_transition();

CREATE OR REPLACE FUNCTION public.validate_device() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' AND (NEW.public_code<>OLD.public_code OR NEW.internal_code<>OLD.internal_code) THEN RAISE EXCEPTION 'Los identificadores son permanentes'; END IF;
 IF TG_OP='INSERT' AND NEW.status<>'disponible' THEN RAISE EXCEPTION 'Los dispositivos nuevos ingresan como disponibles'; END IF;
 IF NEW.status='activo' AND NEW.business_id IS NULL THEN RAISE EXCEPTION 'Un dispositivo activo debe estar asignado a un establecimiento'; END IF;
 IF NEW.branch_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.branches WHERE id=NEW.branch_id AND business_id=NEW.business_id) THEN RAISE EXCEPTION 'La sucursal no pertenece al establecimiento'; END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.record_inventory_movement(_device_id uuid, _movement text, _business_id uuid DEFAULT NULL::uuid, _branch_id uuid DEFAULT NULL::uuid, _notes text DEFAULT ''::text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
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
  IF d.status<>'desactivado' THEN RAISE EXCEPTION 'Solo un dispositivo dado de baja puede volver a entrar al almacén'; END IF;
  UPDATE public.devices SET status='disponible',business_id=NULL,branch_id=NULL,installed_at=NULL,installation_location='' WHERE id=d.id;
 WHEN 'salida' THEN
  IF d.status NOT IN ('disponible','mantenimiento','activo') THEN RAISE EXCEPTION 'El dispositivo ya está dado de baja'; END IF;
  UPDATE public.devices SET status='desactivado' WHERE id=d.id;
 WHEN 'asignacion' THEN
  IF d.status<>'disponible' THEN RAISE EXCEPTION 'Solo se pueden asignar dispositivos disponibles'; END IF;
  IF _business_id IS NULL THEN RAISE EXCEPTION 'Selecciona un establecimiento'; END IF;
  UPDATE public.devices SET business_id=_business_id,branch_id=_branch_id WHERE id=d.id;
 WHEN 'instalacion' THEN
  IF d.status NOT IN ('disponible','mantenimiento') THEN RAISE EXCEPTION 'El dispositivo no puede instalarse en su estado actual'; END IF;
  IF COALESCE(_business_id,d.business_id) IS NULL THEN RAISE EXCEPTION 'Asigna un establecimiento antes de instalar'; END IF;
  UPDATE public.devices SET status='activo',business_id=COALESCE(_business_id,d.business_id),branch_id=CASE WHEN _business_id IS NULL THEN d.branch_id ELSE _branch_id END,installed_at=now() WHERE id=d.id;
 WHEN 'devolucion' THEN
  IF d.status='desactivado' THEN RAISE EXCEPTION 'El dispositivo está dado de baja'; END IF;
  IF d.status='disponible' AND d.business_id IS NULL THEN RAISE EXCEPTION 'El dispositivo ya está en almacén'; END IF;
  UPDATE public.devices SET status='disponible',business_id=NULL,branch_id=NULL,installed_at=NULL,installation_location='' WHERE id=d.id;
 WHEN 'mantenimiento' THEN
  IF d.status NOT IN ('activo','disponible') THEN RAISE EXCEPTION 'El dispositivo no puede pasar a mantenimiento en su estado actual'; END IF;
  UPDATE public.devices SET status='mantenimiento' WHERE id=d.id;
 ELSE RAISE EXCEPTION 'Movimiento no válido';
 END CASE;
 PERFORM set_config('app.explicit_movement','',true);
 INSERT INTO public.inventory_movements(device_id,movement_type,notes,created_by) VALUES(d.id,_movement,COALESCE(NULLIF(trim(_notes),''),prev||' → '||(SELECT status FROM public.devices WHERE id=d.id)),auth.uid()) RETURNING id INTO mid;
 RETURN mid;
END $function$;

ALTER TABLE public.inventory_movements VALIDATE CONSTRAINT inventory_movements_type_check;