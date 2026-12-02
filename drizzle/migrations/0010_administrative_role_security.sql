CREATE OR REPLACE FUNCTION public.is_internal()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('owner','operator')) $$;

CREATE UNIQUE INDEX user_roles_single_role_per_user ON public.user_roles(user_id);

CREATE OR REPLACE FUNCTION public.guard_internal_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'La cuenta asociada al rol es permanente';
  END IF;
  IF NEW.role = 'owner' THEN
    PERFORM pg_advisory_xact_lock(hashtext('nomaa_owner_accounts'));
    IF TG_OP = 'UPDATE' AND OLD.role = 'owner' THEN RETURN NEW; END IF;
    IF TG_OP = 'INSERT' AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=NEW.user_id AND role='owner') THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'No se pueden crear cuentas Owner adicionales';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_internal_role() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guard_internal_role() TO service_role;
CREATE TRIGGER guard_internal_role BEFORE INSERT OR UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.guard_internal_role();

CREATE OR REPLACE FUNCTION public.audit_internal_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public
AS $$
BEGIN
  INSERT INTO public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
  VALUES(auth.uid(), CASE WHEN TG_OP='INSERT' THEN 'CREATE_STAFF' ELSE 'CHANGE_ROLE' END,
    'user_roles', NEW.id, jsonb_build_object('user_id',NEW.user_id,'role',NEW.role));
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.audit_internal_role() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.audit_internal_role() TO service_role;
CREATE TRIGGER audit_internal_role AFTER INSERT OR UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.audit_internal_role();

CREATE OR REPLACE FUNCTION public.provision_operator(_user_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public
AS $$
DECLARE assigned uuid;
BEGIN
  IF NOT public.is_owner() THEN RAISE EXCEPTION 'Solo el owner puede crear usuarios internos'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=_user_id) THEN RAISE EXCEPTION 'La cuenta no existe'; END IF;
  INSERT INTO public.user_roles(user_id,role) VALUES(_user_id,'operator') RETURNING id INTO assigned;
  RETURN assigned;
END $$;
REVOKE ALL ON FUNCTION public.provision_operator(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.provision_operator(uuid) TO authenticated, service_role;

ALTER POLICY profiles_read ON public.profiles USING (public.is_internal() AND (id=auth.uid() OR public.is_owner()));
ALTER POLICY roles_read ON public.user_roles USING (public.is_internal() AND (user_id=auth.uid() OR public.is_owner()));

REVOKE ALL ON public.audit_logs, public.branches, public.businesses, public.destination_history, public.destinations, public.device_events, public.devices, public.inventory_movements, public.plate_lots, public.profiles, public.user_roles FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.audit_logs, public.destination_history, public.device_events, public.inventory_movements, public.plate_lots, public.profiles, public.user_roles FROM authenticated;
GRANT SELECT ON public.audit_logs, public.branches, public.businesses, public.destination_history, public.destinations, public.device_events, public.devices, public.inventory_movements, public.plate_lots, public.profiles, public.user_roles TO authenticated;
GRANT UPDATE(full_name, preferences) ON public.profiles TO authenticated;
REVOKE DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.devices FROM authenticated;
GRANT ALL ON public.audit_logs, public.branches, public.businesses, public.destination_history, public.destinations, public.device_events, public.devices, public.inventory_movements, public.plate_lots, public.profiles, public.user_roles TO service_role;

REVOKE ALL ON FUNCTION public.stamp_destination(), public.validate_device(), public.validate_device_transition() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.stamp_destination(), public.validate_device(), public.validate_device_transition() TO service_role;
