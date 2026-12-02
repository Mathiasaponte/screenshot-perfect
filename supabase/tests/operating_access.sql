-- Real RLS and RPC checks with a temporary Operator role; PASS_ROLLBACK undoes every change.
DO $$
DECLARE owner_id uuid; operator_id uuid; business uuid; plate uuid; request_uuid uuid; n bigint; t text; denied boolean;
BEGIN
 SELECT id INTO owner_id FROM public.profiles WHERE email='mathiasaponte61@gmail.com';
 SELECT id INTO operator_id FROM public.profiles WHERE email='mathias.aponte@colegioalamoscancun.edu.mx';
 IF owner_id IS NULL OR operator_id IS NULL THEN RAISE EXCEPTION 'FAIL account references missing'; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated')::text,true);
 IF EXISTS(SELECT 1 FROM public.devices WHERE physical_code='9999899') THEN RAISE EXCEPTION 'FAIL test code occupied'; END IF;
 INSERT INTO public.businesses(name) VALUES('NOMAA access rollback') RETURNING id INTO business;
 INSERT INTO public.devices(internal_code,physical_code,device_type,received_at) VALUES('TEST-'||gen_random_uuid()::text,'9999899','NFC + QR',now()) RETURNING id INTO plate;
 PERFORM public.record_inventory_movement(plate,'asignacion',business);
 UPDATE public.user_roles SET role='operator' WHERE user_id=operator_id;
 EXECUTE 'SET LOCAL ROLE authenticated';
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',operator_id,'role','authenticated')::text,true);
 request_uuid:=public.create_change_request(plate,'https://example.com/operator','Cliente','whatsapp','Petición real de prueba');
 PERFORM public.change_plate_destination(plate,'https://example.com/operator','otro','','otro','',request_uuid);
 IF NOT EXISTS(SELECT 1 FROM public.destination_history WHERE request_id=request_uuid AND changed_by=operator_id AND operator_name<>'') THEN RAISE EXCEPTION 'FAIL Operator apply and history'; END IF;
 SELECT count(*) INTO n FROM public.device_assignments WHERE device_id=plate;
 IF n<>1 THEN RAISE EXCEPTION 'FAIL Operator cannot read assignment'; END IF;
 SELECT count(*) INTO n FROM public.change_requests WHERE device_id=plate AND status='aplicada';
 IF n<>1 THEN RAISE EXCEPTION 'FAIL Operator cannot read request'; END IF;
 denied:=false; BEGIN INSERT INTO public.change_requests(device_id,requested_url) VALUES(plate,'https://example.com/forged'); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'FAIL direct request write'; END IF;
 denied:=false; BEGIN DELETE FROM public.device_assignments WHERE device_id=plate; EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'FAIL direct assignment delete'; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub','00000000-0000-4000-8000-000000000001','role','authenticated')::text,true);
 FOREACH t IN ARRAY ARRAY['change_requests','device_assignments'] LOOP
  EXECUTE format('SELECT count(*) FROM public.%I',t) INTO n;
  IF n<>0 THEN RAISE EXCEPTION 'FAIL no-role visibility %',t; END IF;
 END LOOP;
 denied:=false; BEGIN PERFORM public.cancel_change_request(request_uuid); EXCEPTION WHEN raise_exception THEN IF position('Acceso no autorizado' IN SQLERRM)>0 THEN denied:=true; ELSE RAISE; END IF; END;
 IF NOT denied THEN RAISE EXCEPTION 'FAIL unauthorized cancellation'; END IF;
 EXECUTE 'RESET ROLE';
 EXECUTE 'SET LOCAL ROLE anon';
 PERFORM set_config('request.jwt.claims','{}',true);
 FOREACH t IN ARRAY ARRAY['change_requests','device_assignments'] LOOP
  BEGIN
   EXECUTE format('SELECT count(*) FROM public.%I',t) INTO n;
   IF n<>0 THEN RAISE EXCEPTION 'FAIL anonymous visibility %',t; END IF;
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 END LOOP;
 EXECUTE 'RESET ROLE';
 RAISE EXCEPTION 'PASS_ROLLBACK: Operator applied and read back a request and history; direct writes/deletes, anonymous reads and no-role access blocked; both existing Owner roles restored by rollback.';
END $$;