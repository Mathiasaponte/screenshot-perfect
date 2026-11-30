CREATE OR REPLACE FUNCTION public.track_device() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF current_setting('app.explicit_movement', true) = '1' THEN RETURN NEW; END IF; IF TG_OP='INSERT' THEN INSERT INTO public.inventory_movements(device_id,movement_type,created_by) VALUES(NEW.id,'entrada',auth.uid()); ELSIF NEW.status IS DISTINCT FROM OLD.status THEN INSERT INTO public.inventory_movements(device_id,movement_type,notes,created_by) VALUES(NEW.id,NEW.status,OLD.status||' → '||NEW.status,auth.uid()); END IF; RETURN NEW; END $$;

CREATE FUNCTION public.record_inventory_movement(_device_id uuid, _movement text, _business_id uuid DEFAULT NULL, _branch_id uuid DEFAULT NULL, _notes text DEFAULT '') RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
  IF d.status NOT IN ('disponible','mantenimiento') THEN RAISE EXCEPTION 'Solo puede darse de baja un dispositivo disponible o en mantenimiento'; END IF;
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
  IF d.status NOT IN ('activo','mantenimiento') AND d.business_id IS NULL THEN RAISE EXCEPTION 'El dispositivo ya está en almacén'; END IF;
  IF d.status='desactivado' THEN RAISE EXCEPTION 'El dispositivo está dado de baja'; END IF;
  UPDATE public.devices SET status='disponible',business_id=NULL,branch_id=NULL,installed_at=NULL,installation_location='' WHERE id=d.id;
 WHEN 'mantenimiento' THEN
  IF d.status NOT IN ('activo','disponible') THEN RAISE EXCEPTION 'El dispositivo no puede pasar a mantenimiento en su estado actual'; END IF;
  UPDATE public.devices SET status='mantenimiento' WHERE id=d.id;
 ELSE RAISE EXCEPTION 'Movimiento no válido';
 END CASE;
 PERFORM set_config('app.explicit_movement','',true);
 INSERT INTO public.inventory_movements(device_id,movement_type,notes,created_by) VALUES(d.id,_movement,COALESCE(NULLIF(trim(_notes),''),prev||' → '||(SELECT status FROM public.devices WHERE id=d.id)),auth.uid()) RETURNING id INTO mid;
 RETURN mid;
END $$;
REVOKE ALL ON FUNCTION public.record_inventory_movement(uuid,text,uuid,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_inventory_movement(uuid,text,uuid,uuid,text) TO authenticated;
CREATE INDEX IF NOT EXISTS events_type_time ON public.device_events(event_type, occurred_at);