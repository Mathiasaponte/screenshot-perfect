ALTER TABLE public.businesses ADD COLUMN notes text NOT NULL DEFAULT '';

CREATE TABLE public.device_assignments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 device_id uuid NOT NULL REFERENCES public.devices(id),
 business_id uuid NOT NULL REFERENCES public.businesses(id),
 branch_id uuid REFERENCES public.branches(id),
 physical_code text,
 business_name text NOT NULL,
 branch_name text NOT NULL DEFAULT '',
 started_at timestamptz NOT NULL DEFAULT now(),
 ended_at timestamptz,
 assigned_by uuid,
 assigned_operator_name text NOT NULL DEFAULT '',
 ended_by uuid,
 ended_operator_name text NOT NULL DEFAULT '',
 end_reason text,
 source text NOT NULL DEFAULT 'movimiento'
);
GRANT SELECT ON public.device_assignments TO authenticated;
GRANT ALL ON public.device_assignments TO service_role;
ALTER TABLE public.device_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY assignments_read ON public.device_assignments FOR SELECT TO authenticated USING(public.is_internal());
CREATE UNIQUE INDEX assignment_one_current ON public.device_assignments(device_id) WHERE ended_at IS NULL;
CREATE INDEX assignment_device_history ON public.device_assignments(device_id,started_at DESC,id);

INSERT INTO public.device_assignments(device_id,business_id,branch_id,physical_code,business_name,branch_name,source)
SELECT d.id,d.business_id,d.branch_id,d.physical_code,b.name,COALESCE(br.name,''),'registro_inicial'
FROM public.devices d JOIN public.businesses b ON b.id=d.business_id LEFT JOIN public.branches br ON br.id=d.branch_id
WHERE d.retired_at IS NULL;

CREATE TABLE public.change_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 device_id uuid NOT NULL REFERENCES public.devices(id),
 assignment_id uuid REFERENCES public.device_assignments(id),
 business_id uuid REFERENCES public.businesses(id),
 branch_id uuid REFERENCES public.branches(id),
 physical_code text,
 business_name text NOT NULL DEFAULT '',
 branch_name text NOT NULL DEFAULT '',
 previous_url text,
 requested_url text NOT NULL,
 requested_by text NOT NULL DEFAULT '',
 channel text NOT NULL DEFAULT 'otro' CHECK(channel IN ('whatsapp','llamada','presencial','otro')),
 notes text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'pendiente' CHECK(status IN ('pendiente','aplicada','cancelada')),
 created_at timestamptz NOT NULL DEFAULT now(),
 created_by uuid,
 operator_name text NOT NULL DEFAULT '',
 applied_at timestamptz,
 completed_by uuid,
 completed_operator_name text NOT NULL DEFAULT ''
);
GRANT SELECT ON public.change_requests TO authenticated;
GRANT ALL ON public.change_requests TO service_role;
ALTER TABLE public.change_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY requests_read ON public.change_requests FOR SELECT TO authenticated USING(public.is_internal());
CREATE INDEX requests_device_history ON public.change_requests(device_id,created_at DESC,id);
CREATE INDEX requests_status_date ON public.change_requests(status,created_at DESC);

ALTER TABLE public.destination_history
 ADD COLUMN request_id uuid REFERENCES public.change_requests(id),
 ADD COLUMN assignment_id uuid REFERENCES public.device_assignments(id),
 ADD COLUMN business_id uuid REFERENCES public.businesses(id),
 ADD COLUMN branch_id uuid REFERENCES public.branches(id),
 ADD COLUMN physical_code text,
 ADD COLUMN business_name text,
 ADD COLUMN branch_name text,
 ADD COLUMN operator_name text,
 ADD COLUMN requested_by text,
 ADD COLUMN channel text,
 ADD COLUMN notes text;
CREATE INDEX destination_device_history ON public.destination_history(device_id,created_at DESC,id);
CREATE UNIQUE INDEX destination_history_request_unique ON public.destination_history(request_id) WHERE request_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.protect_operational_history()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'El historial operativo no se puede borrar'; END IF;
 IF TG_TABLE_NAME='device_assignments' THEN
  IF COALESCE(current_setting('app.assignment_history_write',true),'')<>'1' OR OLD.ended_at IS NOT NULL OR NEW.ended_at IS NULL OR
   (to_jsonb(NEW)-ARRAY['ended_at','ended_by','ended_operator_name','end_reason']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['ended_at','ended_by','ended_operator_name','end_reason'])
  THEN RAISE EXCEPTION 'La asignación histórica es permanente'; END IF;
 ELSIF TG_TABLE_NAME='change_requests' THEN
  IF COALESCE(current_setting('app.request_history_write',true),'')<>'1' OR OLD.status<>'pendiente' OR NEW.status NOT IN ('aplicada','cancelada') OR
   (to_jsonb(NEW)-ARRAY['status','applied_at','completed_by','completed_operator_name']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','applied_at','completed_by','completed_operator_name'])
  THEN RAISE EXCEPTION 'La solicitud histórica es permanente'; END IF;
 ELSE RAISE EXCEPTION 'El historial de destinos es permanente'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.protect_operational_history() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.protect_operational_history() TO service_role;
CREATE TRIGGER protect_assignments BEFORE UPDATE OR DELETE ON public.device_assignments FOR EACH ROW EXECUTE FUNCTION public.protect_operational_history();
CREATE TRIGGER protect_requests BEFORE UPDATE OR DELETE ON public.change_requests FOR EACH ROW EXECUTE FUNCTION public.protect_operational_history();
CREATE TRIGGER protect_destinations_history BEFORE UPDATE OR DELETE ON public.destination_history FOR EACH ROW EXECUTE FUNCTION public.protect_operational_history();

CREATE OR REPLACE FUNCTION public.enforce_assignment_movement()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' AND (NEW.business_id IS NOT NULL OR NEW.branch_id IS NOT NULL) THEN RAISE EXCEPTION 'Registra la asignación desde Inventario'; END IF;
 IF TG_OP='UPDATE' AND (NEW.business_id IS DISTINCT FROM OLD.business_id OR NEW.branch_id IS DISTINCT FROM OLD.branch_id) AND COALESCE(current_setting('app.explicit_movement',true),'')<>'1' THEN RAISE EXCEPTION 'La asignación solo cambia mediante un movimiento de inventario'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_assignment_movement() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_assignment_movement() TO service_role;
CREATE TRIGGER enforce_assignment_movement BEFORE INSERT OR UPDATE ON public.devices FOR EACH ROW EXECUTE FUNCTION public.enforce_assignment_movement();

CREATE OR REPLACE FUNCTION public.track_assignment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE actor_name text; previous_flag text;
BEGIN
 IF NEW.business_id IS NOT DISTINCT FROM OLD.business_id AND NEW.branch_id IS NOT DISTINCT FROM OLD.branch_id AND NEW.retired_at IS NOT DISTINCT FROM OLD.retired_at THEN RETURN NEW; END IF;
 SELECT full_name INTO actor_name FROM public.profiles WHERE id=auth.uid();
 previous_flag:=COALESCE(current_setting('app.assignment_history_write',true),'');
 PERFORM set_config('app.assignment_history_write','1',true);
 UPDATE public.device_assignments SET ended_at=now(),ended_by=auth.uid(),ended_operator_name=COALESCE(actor_name,''),end_reason=CASE WHEN NEW.retired_at IS NOT NULL THEN 'baja' WHEN NEW.business_id IS NULL THEN 'devolucion' ELSE 'reasignacion' END WHERE device_id=NEW.id AND ended_at IS NULL;
 PERFORM set_config('app.assignment_history_write',previous_flag,true);
 IF NEW.business_id IS NOT NULL AND NEW.retired_at IS NULL THEN
  INSERT INTO public.device_assignments(device_id,business_id,branch_id,physical_code,business_name,branch_name,assigned_by,assigned_operator_name)
  SELECT NEW.id,NEW.business_id,NEW.branch_id,NEW.physical_code,b.name,COALESCE(br.name,''),auth.uid(),COALESCE(actor_name,'') FROM public.businesses b LEFT JOIN public.branches br ON br.id=NEW.branch_id WHERE b.id=NEW.business_id;
 END IF;
 -- Preserve the previous URL but never install a returned plate into a new business with its old active destination.
 IF OLD.business_id IS NOT NULL OR OLD.branch_id IS NOT NULL THEN
  UPDATE public.destinations SET is_active=false WHERE device_id=NEW.id AND is_active;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.track_assignment() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.track_assignment() TO service_role;
CREATE TRIGGER device_assignment_history AFTER UPDATE ON public.devices FOR EACH ROW EXECUTE FUNCTION public.track_assignment();

CREATE OR REPLACE FUNCTION public.create_change_request(_device_id uuid,_url text,_requested_by text DEFAULT '',_channel text DEFAULT 'otro',_notes text DEFAULT '')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.devices%ROWTYPE; request_id uuid; actor_name text;
BEGIN
 IF NOT public.is_internal() THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 IF _url IS NULL OR length(_url)>2048 OR _url !~ '^https?://[A-Za-z0-9.-]+(:[0-9]{1,5})?([/?#].*)?$' OR _url ~ '[[:space:]]' THEN RAISE EXCEPTION 'Usa una URL HTTP o HTTPS válida y sin credenciales'; END IF;
 IF _channel IS NULL OR _channel NOT IN ('whatsapp','llamada','presencial','otro') OR length(COALESCE(_requested_by,''))>150 OR length(COALESCE(_notes,''))>2000 THEN RAISE EXCEPTION 'Datos de solicitud inválidos'; END IF;
 SELECT * INTO d FROM public.devices WHERE id=_device_id FOR UPDATE;
 IF NOT FOUND OR d.retired_at IS NOT NULL THEN RAISE EXCEPTION 'La placa no existe o está dada de baja'; END IF;
 IF d.business_id IS NULL THEN RAISE EXCEPTION 'Asigna la placa antes de registrar una solicitud'; END IF;
 SELECT full_name INTO actor_name FROM public.profiles WHERE id=auth.uid();
 INSERT INTO public.change_requests(device_id,assignment_id,business_id,branch_id,physical_code,business_name,branch_name,previous_url,requested_url,requested_by,channel,notes,created_by,operator_name)
 SELECT d.id,(SELECT id FROM public.device_assignments WHERE device_id=d.id AND ended_at IS NULL),d.business_id,d.branch_id,d.physical_code,b.name,COALESCE(br.name,''),(SELECT destination_url FROM public.destinations WHERE device_id=d.id),_url,COALESCE(_requested_by,''),_channel,COALESCE(_notes,''),auth.uid(),COALESCE(actor_name,'') FROM public.businesses b LEFT JOIN public.branches br ON br.id=d.branch_id WHERE b.id=d.business_id RETURNING id INTO request_id;
 RETURN request_id;
END $$;
REVOKE ALL ON FUNCTION public.create_change_request(uuid,text,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_change_request(uuid,text,text,text,text) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.track_destination()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.devices%ROWTYPE; r public.change_requests%ROWTYPE; rid uuid; previous_url text; actor_name text; previous_flag text;
BEGIN
 rid:=NULLIF(current_setting('app.change_request_id',true),'')::uuid;
 IF TG_OP='UPDATE' AND NEW.destination_url IS NOT DISTINCT FROM OLD.destination_url AND rid IS NULL THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN previous_url:=OLD.destination_url; END IF;
 SELECT * INTO d FROM public.devices WHERE id=NEW.device_id;
 SELECT full_name INTO actor_name FROM public.profiles WHERE id=auth.uid();
 IF rid IS NULL THEN
  INSERT INTO public.change_requests(device_id,assignment_id,business_id,branch_id,physical_code,business_name,branch_name,previous_url,requested_url,channel,status,created_by,operator_name,applied_at,completed_by,completed_operator_name)
  VALUES(d.id,(SELECT id FROM public.device_assignments WHERE device_id=d.id AND ended_at IS NULL),d.business_id,d.branch_id,d.physical_code,COALESCE((SELECT name FROM public.businesses WHERE id=d.business_id),''),COALESCE((SELECT name FROM public.branches WHERE id=d.branch_id),''),previous_url,NEW.destination_url,'otro','aplicada',auth.uid(),COALESCE(actor_name,''),now(),auth.uid(),COALESCE(actor_name,'')) RETURNING * INTO r;
 ELSE
  SELECT * INTO r FROM public.change_requests WHERE id=rid FOR UPDATE;
  IF NOT FOUND OR r.device_id<>NEW.device_id OR r.status<>'pendiente' OR r.requested_url<>NEW.destination_url THEN RAISE EXCEPTION 'Solicitud incompatible con el cambio'; END IF;
 END IF;
 INSERT INTO public.destination_history(device_id,previous_url,new_url,changed_by,request_id,assignment_id,business_id,branch_id,physical_code,business_name,branch_name,operator_name,requested_by,channel,notes)
 VALUES(NEW.device_id,previous_url,NEW.destination_url,auth.uid(),r.id,r.assignment_id,d.business_id,d.branch_id,d.physical_code,r.business_name,r.branch_name,COALESCE(actor_name,''),r.requested_by,r.channel,r.notes);
 IF r.status='pendiente' THEN
  previous_flag:=COALESCE(current_setting('app.request_history_write',true),''); PERFORM set_config('app.request_history_write','1',true);
  UPDATE public.change_requests SET status='aplicada',applied_at=now(),completed_by=auth.uid(),completed_operator_name=COALESCE(actor_name,'') WHERE id=r.id;
  PERFORM set_config('app.request_history_write',previous_flag,true);
 END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.change_plate_destination(_device_id uuid,_url text,_type text DEFAULT 'otro',_requested_by text DEFAULT '',_channel text DEFAULT 'otro',_notes text DEFAULT '',_request_id uuid DEFAULT NULL,_is_active boolean DEFAULT true)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.devices%ROWTYPE; r public.change_requests%ROWTYPE; rid uuid; destination_id uuid; previous_flag text;
BEGIN
 IF NOT public.is_internal() THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 IF _type IS NULL OR _type NOT IN ('Google Reviews','WhatsApp','menú','reservaciones','sitio web','otro') OR _is_active IS NULL THEN RAISE EXCEPTION 'Tipo de destino inválido'; END IF;
 SELECT * INTO d FROM public.devices WHERE id=_device_id FOR UPDATE;
 IF NOT FOUND OR d.retired_at IS NOT NULL THEN RAISE EXCEPTION 'La placa no existe o está dada de baja'; END IF;
 rid:=_request_id;
 IF rid IS NULL THEN rid:=public.create_change_request(_device_id,_url,_requested_by,_channel,_notes); END IF;
 SELECT * INTO r FROM public.change_requests WHERE id=rid FOR UPDATE;
 IF NOT FOUND OR r.device_id<>d.id OR r.status<>'pendiente' OR r.requested_url<>_url THEN RAISE EXCEPTION 'La solicitud no está pendiente o no corresponde a la placa y URL'; END IF;
 IF r.business_id IS DISTINCT FROM d.business_id OR r.branch_id IS DISTINCT FROM d.branch_id OR r.assignment_id IS DISTINCT FROM (SELECT id FROM public.device_assignments WHERE device_id=d.id AND ended_at IS NULL) THEN RAISE EXCEPTION 'La placa cambió de asignación; registra una nueva solicitud'; END IF;
 IF r.previous_url IS DISTINCT FROM (SELECT destination_url FROM public.destinations WHERE device_id=d.id) THEN RAISE EXCEPTION 'El destino cambió después de la solicitud; revísala antes de continuar'; END IF;
 previous_flag:=COALESCE(current_setting('app.change_request_id',true),''); PERFORM set_config('app.change_request_id',rid::text,true);
 INSERT INTO public.destinations(device_id,destination_url,destination_type,is_active) VALUES(_device_id,_url,_type,_is_active)
 ON CONFLICT(device_id) DO UPDATE SET destination_url=EXCLUDED.destination_url,destination_type=EXCLUDED.destination_type,is_active=EXCLUDED.is_active RETURNING id INTO destination_id;
 PERFORM set_config('app.change_request_id',previous_flag,true);
 RETURN destination_id;
END $$;
REVOKE ALL ON FUNCTION public.change_plate_destination(uuid,text,text,text,text,text,uuid,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.change_plate_destination(uuid,text,text,text,text,text,uuid,boolean) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.cancel_change_request(_request_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE previous_flag text; actor_name text;
BEGIN
 IF NOT public.is_internal() THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 SELECT full_name INTO actor_name FROM public.profiles WHERE id=auth.uid();
 previous_flag:=COALESCE(current_setting('app.request_history_write',true),''); PERFORM set_config('app.request_history_write','1',true);
 UPDATE public.change_requests SET status='cancelada',applied_at=now(),completed_by=auth.uid(),completed_operator_name=COALESCE(actor_name,'') WHERE id=_request_id AND status='pendiente';
 IF NOT FOUND THEN RAISE EXCEPTION 'La solicitud no existe o ya fue atendida'; END IF;
 PERFORM set_config('app.request_history_write',previous_flag,true);
END $$;
REVOKE ALL ON FUNCTION public.cancel_change_request(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.cancel_change_request(uuid) TO authenticated,service_role;
