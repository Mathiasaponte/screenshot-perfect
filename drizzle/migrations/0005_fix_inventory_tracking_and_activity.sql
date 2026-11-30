CREATE OR REPLACE FUNCTION public.track_device() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE mv text;
BEGIN
 IF current_setting('app.explicit_movement', true) = '1' THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' THEN
  INSERT INTO public.inventory_movements(device_id,movement_type,created_by) VALUES(NEW.id,'entrada',auth.uid());
 ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
  -- Map a direct status edit to the inventory movement it represents; never store a raw status.
  mv := CASE
   WHEN OLD.status='desactivado' AND NEW.status='disponible' THEN 'entrada'
   WHEN NEW.status='activo' THEN 'instalacion'
   WHEN NEW.status='mantenimiento' THEN 'mantenimiento'
   WHEN NEW.status='disponible' THEN 'devolucion'
   WHEN NEW.status='desactivado' THEN 'salida'
  END;
  INSERT INTO public.inventory_movements(device_id,movement_type,notes,created_by) VALUES(NEW.id,mv,OLD.status||' → '||NEW.status||' (editor)',auth.uid());
 END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.validate_device_transition() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.status IS DISTINCT FROM OLD.status AND OLD.status='desactivado' AND NEW.status<>'disponible' THEN
  RAISE EXCEPTION 'Un dispositivo dado de baja debe registrar una entrada al almacén antes de volver a operar';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER device_transition BEFORE UPDATE OF status ON public.devices FOR EACH ROW EXECUTE FUNCTION public.validate_device_transition();

ALTER TABLE public.inventory_movements ADD CONSTRAINT inventory_movements_type_check CHECK (movement_type IN ('entrada','salida','asignacion','instalacion','devolucion','mantenimiento')) NOT VALID;

CREATE OR REPLACE FUNCTION public.device_activity() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.is_internal() THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 RETURN jsonb_build_object(
  'latest',(SELECT max(occurred_at) FROM public.device_events WHERE event_type='redirect'),
  'devices',(SELECT COALESCE(jsonb_agg(jsonb_build_object('device_id',device_id,'last',last,'total',total)),'[]'::jsonb)
   FROM (SELECT device_id,max(occurred_at) AS last,count(*) AS total FROM public.device_events WHERE event_type='redirect' GROUP BY device_id) x));
END $$;
REVOKE ALL ON FUNCTION public.device_activity() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.device_activity() TO authenticated;
CREATE INDEX IF NOT EXISTS events_redirect_device ON public.device_events(device_id, occurred_at DESC) WHERE event_type='redirect';