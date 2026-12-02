-- Verified using the privileged database query tool, not the read-only sandbox connection.
-- PASS_ROLLBACK is an intentional final exception: every fixture and audit write is undone.
-- No devices, physical codes, destinations, inventory or lots are changed.
DO $$
DECLARE owner_id uuid; operator_id uuid; t text; stmt text; n bigint; denied boolean; assigned uuid;
BEGIN
 SELECT p.id INTO owner_id FROM public.profiles p JOIN public.user_roles r ON r.user_id=p.id WHERE p.email='mathiasaponte61@gmail.com' AND r.role='owner';
 SELECT p.id INTO operator_id FROM public.profiles p WHERE p.email='mathias.aponte@colegioalamoscancun.edu.mx';
 IF owner_id IS NULL OR operator_id IS NULL THEN RAISE EXCEPTION 'FAIL missing test account references'; END IF;
 UPDATE public.user_roles SET role='operator' WHERE user_id=operator_id;
 EXECUTE 'SET LOCAL ROLE anon';
 PERFORM set_config('request.jwt.claims','{}',true);
 FOREACH t IN ARRAY ARRAY['audit_logs','branches','businesses','destination_history','destinations','device_events','devices','inventory_movements','plate_lots','profiles','user_roles'] LOOP
  denied:=false;
  BEGIN EXECUTE format('SELECT count(*) FROM public.%I',t); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'FAIL anonymous can read %',t; END IF;
 END LOOP;
 denied:=false; BEGIN PERFORM public.device_activity(); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'FAIL anonymous activity'; END IF;
 EXECUTE 'RESET ROLE';
 EXECUTE 'SET LOCAL ROLE authenticated';
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub','00000000-0000-4000-8000-000000000001','role','authenticated')::text,true);
 IF public.is_internal() OR public.is_owner() THEN RAISE EXCEPTION 'FAIL no-role flags'; END IF;
 FOREACH t IN ARRAY ARRAY['audit_logs','branches','businesses','destination_history','destinations','device_events','devices','inventory_movements','plate_lots','profiles','user_roles'] LOOP
  EXECUTE format('SELECT count(*) FROM public.%I',t) INTO n;
  IF n<>0 THEN RAISE EXCEPTION 'FAIL no-role reads %',t; END IF;
 END LOOP;
 FOREACH stmt IN ARRAY ARRAY[
  'SELECT public.device_activity()',
  'SELECT public.dashboard_summary(30)',
  'SELECT public.reserve_plate_lot(''9999900'',1)',
  'SELECT public.import_plates(ARRAY[''9999900''])',
  'SELECT public.register_plate(''9999900'')',
  'SELECT public.mark_plate_received(''00000000-0000-4000-8000-000000000001''::uuid)',
  'SELECT public.record_inventory_movement(''00000000-0000-4000-8000-000000000001''::uuid,''salida'')',
  'SELECT public.provision_operator(''00000000-0000-4000-8000-000000000001''::uuid)'
 ] LOOP
  denied:=false;
  BEGIN EXECUTE stmt;
  EXCEPTION WHEN raise_exception THEN IF position('Acceso no autorizado' IN SQLERRM)>0 OR position('Solo el owner' IN SQLERRM)>0 THEN denied:=true; ELSE RAISE; END IF;
  END;
  IF NOT denied THEN RAISE EXCEPTION 'FAIL no-role RPC %',stmt; END IF;
 END LOOP;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',operator_id,'role','authenticated')::text,true);
 IF NOT public.is_internal() OR public.is_owner() THEN RAISE EXCEPTION 'FAIL Operator flags'; END IF;
 PERFORM public.device_activity(); PERFORM public.dashboard_summary(30);
 SELECT count(*) INTO n FROM public.profiles; IF n<>1 THEN RAISE EXCEPTION 'FAIL Operator profiles %',n; END IF;
 SELECT count(*) INTO n FROM public.user_roles; IF n<>1 THEN RAISE EXCEPTION 'FAIL Operator roles %',n; END IF;
 UPDATE public.profiles SET full_name=full_name WHERE id=operator_id; IF NOT FOUND THEN RAISE EXCEPTION 'FAIL own profile edit'; END IF;
 UPDATE public.profiles SET full_name=full_name WHERE id=owner_id; IF FOUND THEN RAISE EXCEPTION 'FAIL edit Owner profile'; END IF;
 denied:=false; BEGIN UPDATE public.user_roles SET role='owner' WHERE user_id=operator_id; EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'FAIL Operator role update'; END IF;
 denied:=false; BEGIN UPDATE public.profiles SET email='forbidden@example.com' WHERE id=operator_id; EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'FAIL Operator email update'; END IF;
 denied:=false; BEGIN PERFORM public.provision_operator(operator_id); EXCEPTION WHEN raise_exception THEN IF position('Solo el owner' IN SQLERRM)>0 THEN denied:=true; ELSE RAISE; END IF; END;
 IF NOT denied THEN RAISE EXCEPTION 'FAIL Operator provisioning'; END IF;
 EXECUTE 'RESET ROLE';
 DELETE FROM public.user_roles WHERE user_id=operator_id;
 EXECUTE 'SET LOCAL ROLE authenticated';
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated')::text,true);
 IF NOT public.is_owner() THEN RAISE EXCEPTION 'FAIL Owner flag'; END IF;
 assigned:=public.provision_operator(operator_id);
 SELECT count(*) INTO n FROM public.audit_logs WHERE entity_id=assigned AND actor_id=owner_id AND action='CREATE_STAFF' AND metadata->>'role'='operator';
 IF n<>1 THEN RAISE EXCEPTION 'FAIL provisioning audit'; END IF;
 SELECT count(*) INTO n FROM public.profiles WHERE id IN (operator_id,owner_id); IF n<>2 THEN RAISE EXCEPTION 'FAIL Owner team visibility'; END IF;
 EXECUTE 'RESET ROLE';
 denied:=false; BEGIN UPDATE public.user_roles SET role='owner' WHERE user_id=operator_id; EXCEPTION WHEN raise_exception THEN IF position('No se pueden crear cuentas Owner adicionales' IN SQLERRM)>0 THEN denied:=true; ELSE RAISE; END IF; END;
 IF NOT denied THEN RAISE EXCEPTION 'FAIL privileged Owner escalation'; END IF;
 denied:=false; BEGIN INSERT INTO public.user_roles(user_id,role) VALUES(owner_id,'operator'); EXCEPTION WHEN unique_violation THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'FAIL multiple roles'; END IF;
 RAISE EXCEPTION 'PASS_ROLLBACK: anonymous and no-role cannot read administrative data; all operational RPC deny no-role; Operator profile-only/team-denied/provisioning-denied; Owner provisioning has actor audit; new Owner and multiple roles blocked. All temporary changes rolled back.';
END $$;
