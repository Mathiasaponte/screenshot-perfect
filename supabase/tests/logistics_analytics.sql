-- All writes and temporary role changes are intentionally rolled back by the final PASS_ROLLBACK.
DO $$
DECLARE owner_id uuid; operator_id uuid; a uuid; b uuid; branch uuid; lot uuid; p1 uuid; p2 uuid; original_public text; report jsonb; blocked boolean; before_count bigint;
BEGIN
 SELECT id INTO owner_id FROM public.profiles WHERE email='mathiasaponte61@gmail.com';
 SELECT id INTO operator_id FROM public.profiles WHERE email='mathias.aponte@colegioalamoscancun.edu.mx';
 IF owner_id IS NULL OR operator_id IS NULL THEN RAISE EXCEPTION 'FAIL account references'; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated')::text,true);
 IF EXISTS(SELECT 1 FROM public.devices WHERE physical_code IN ('9999870','9999871')) THEN RAISE EXCEPTION 'FAIL fixture codes occupied'; END IF;
 INSERT INTO public.businesses(name) VALUES('TEST logistics A') RETURNING id INTO a;
 INSERT INTO public.businesses(name) VALUES('TEST logistics B') RETURNING id INTO b;
 INSERT INTO public.branches(business_id,name) VALUES(a,'TEST branch A') RETURNING id INTO branch;
 INSERT INTO public.plate_lots(code,first_code,last_code,quantity,created_by) VALUES('TEST-LOT-'||gen_random_uuid()::text,'9999870','9999871',2,owner_id) RETURNING id INTO lot;
 INSERT INTO public.devices(internal_code,physical_code,device_type,lot_id) VALUES('TEST-'||gen_random_uuid()::text,'9999870','NFC + QR',lot) RETURNING id,public_code INTO p1,original_public;
 INSERT INTO public.devices(internal_code,physical_code,device_type,lot_id) VALUES('TEST-'||gen_random_uuid()::text,'9999871','NFC + QR',lot) RETURNING id INTO p2;
 PERFORM public.save_lot_details(lot,'Proveedor prueba',2500,'2026-01-05','2026-01-10','2026-01-12','enviado','Notas','["https://example.com/document.pdf"]'::jsonb);
 IF NOT EXISTS(SELECT 1 FROM public.plate_lots WHERE id=lot AND cost_unit=1250 AND cost_total=2500) THEN RAISE EXCEPTION 'FAIL unit cost'; END IF;
 blocked:=false; BEGIN PERFORM set_config('app.lot_write','1',true); UPDATE public.plate_lots SET first_code='9999869' WHERE id=lot; EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'FAIL lot range mutation'; END IF;
 PERFORM set_config('app.lot_write','',true);
 blocked:=false; BEGIN PERFORM public.record_inventory_movement(p1,'asignacion',a,branch,'Sin recibir'); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'FAIL unreceived assignment'; END IF;
 blocked:=false; BEGIN PERFORM public.save_lot_details(lot,'Proveedor',2500,NULL,NULL,NULL,'recibido_completo'); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'FAIL premature full receipt'; END IF;
 PERFORM public.mark_plate_received(p1);
 IF NOT EXISTS(SELECT 1 FROM public.plate_lots WHERE id=lot AND status='recibido_parcial' AND received_on IS NOT NULL) THEN RAISE EXCEPTION 'FAIL partial receipt'; END IF;
 SELECT count(*) INTO before_count FROM public.inventory_movements WHERE device_id=p1;
 blocked:=false; BEGIN PERFORM public.mark_plate_received(p1); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked OR before_count<>(SELECT count(*) FROM public.inventory_movements WHERE device_id=p1) THEN RAISE EXCEPTION 'FAIL duplicate receipt'; END IF;
 PERFORM public.mark_plate_received(p2);
 IF NOT EXISTS(SELECT 1 FROM public.plate_lots WHERE id=lot AND status='recibido_completo') THEN RAISE EXCEPTION 'FAIL complete receipt'; END IF;
 PERFORM public.save_lot_details(lot,'Proveedor',2500,NULL,NULL,NULL,'cerrado');
 blocked:=false; BEGIN PERFORM public.save_lot_details(lot,'Proveedor',2500,NULL,NULL,NULL,'pedido'); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'FAIL backward lot state'; END IF;
 PERFORM public.record_inventory_movement(p1,'asignacion',a,branch,'Asignación A');
 blocked:=false; BEGIN PERFORM public.record_inventory_movement(p1,'asignacion',a,branch,'Duplicada'); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'FAIL duplicate assignment'; END IF;
 PERFORM public.change_plate_destination(p1,'https://example.com/a');
 PERFORM public.record_inventory_movement(p1,'instalacion',NULL,NULL,'Instalación A');
 PERFORM public.record_inventory_movement(p1,'devolucion',NULL,NULL,'Devolución A');
 PERFORM public.record_inventory_movement(p1,'asignacion',b,NULL,'Asignación B');
 PERFORM public.record_inventory_movement(p2,'asignacion',a,branch,'Placa sin actividad');
 INSERT INTO public.device_events(device_id,event_type,occurred_at,business_id,branch_id,physical_code) VALUES
 (p1,'redirect','2026-01-31 23:59:59+00',a,branch,'9999870'),
 (p1,'redirect','2026-02-01 00:00:00+00',b,NULL,'9999870'),
 (p1,'redirect','2026-02-01 23:59:59+00',a,branch,'9999870'),
 (p1,'redirect','2026-02-02 00:00:00+00',a,branch,'9999870'),
 (p1,'qr','2026-02-01 12:00:00+00',a,branch,'9999870');
 UPDATE public.user_roles SET role='operator' WHERE user_id=operator_id;
 EXECUTE 'SET LOCAL ROLE authenticated';
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',operator_id,'role','authenticated')::text,true);
 report:=public.analytics_report('2026-01-31','2026-02-01',a);
 IF (report->>'total')::int<>3 OR (report->>'period')::int<>2 OR (report->>'no_activity')::int<>1 THEN RAISE EXCEPTION 'FAIL filtered totals %',report; END IF;
 IF jsonb_array_length(report->'daily')<>2 OR (report->'daily'->0->>'total')::int<>1 OR (report->'daily'->1->>'total')::int<>1 THEN RAISE EXCEPTION 'FAIL inclusive UTC dates'; END IF;
 IF (SELECT sum((x->>'total')::int) FROM jsonb_array_elements(report->'weekly') x)<>2 OR jsonb_array_length(report->'monthly')<>2 THEN RAISE EXCEPTION 'FAIL weekly monthly aggregates'; END IF;
 IF jsonb_array_length(report->'by_business')<>1 OR report->'by_business'->0->>'id'<>a::text OR (report->'by_branch'->0->>'total')::int<>2 THEN RAISE EXCEPTION 'FAIL event-time attribution'; END IF;
 IF (report->>'latest')::timestamptz<>'2026-02-02 00:00:00+00'::timestamptz THEN RAISE EXCEPTION 'FAIL historical latest'; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(report->'by_device') x WHERE x->>'device_id'=p2::text AND (x->>'total')::int=0) THEN RAISE EXCEPTION 'FAIL silent plate'; END IF;
 PERFORM public.save_lot_details(lot,'Proveedor operador',2500,NULL,NULL,NULL,'cerrado');
 PERFORM public.record_inventory_movement(p1,'salida',NULL,NULL,'Retiro prueba',true);
 IF NOT EXISTS(SELECT 1 FROM public.inventory_movements WHERE device_id=p1 AND previous_status='disponible' AND new_status='desactivado' AND created_by=operator_id AND operator_name<>'' AND notes='Retiro prueba') THEN RAISE EXCEPTION 'FAIL movement snapshot'; END IF;
 blocked:=false; BEGIN PERFORM public.record_inventory_movement(p1,'entrada',NULL,NULL,'Intento Operator',false); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'FAIL Operator special reentry'; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated')::text,true);
 blocked:=false; BEGIN PERFORM public.record_inventory_movement(p1,'entrada',NULL,NULL,'Sin autorización',true); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'FAIL normal Owner reentry'; END IF;
 blocked:=false; BEGIN PERFORM public.record_inventory_movement(p1,'entrada',NULL,NULL,' ',false); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'FAIL missing reason'; END IF;
 blocked:=false; BEGIN UPDATE public.devices SET retired_at=NULL,status='disponible' WHERE id=p1; EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'FAIL direct retirement reversal'; END IF;
 PERFORM public.record_inventory_movement(p1,'entrada',NULL,NULL,'Inspección y autorización Owner',false);
 IF NOT EXISTS(SELECT 1 FROM public.devices WHERE id=p1 AND status='disponible' AND retired_at IS NULL AND received_at IS NOT NULL AND business_id IS NULL AND public_code=original_public AND physical_code='9999870' AND lot_id=lot) THEN RAISE EXCEPTION 'FAIL authorized reentry identity'; END IF;
 blocked:=false; BEGIN DELETE FROM public.inventory_movements WHERE device_id=p1; EXCEPTION WHEN insufficient_privilege OR raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'FAIL history deletion'; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub','00000000-0000-4000-8000-000000000001','role','authenticated')::text,true);
 blocked:=false; BEGIN PERFORM public.analytics_report('2026-01-31','2026-02-01'); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'FAIL no-role analytics'; END IF;
 blocked:=false; BEGIN PERFORM public.save_lot_details(lot,'Sin rol'); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'FAIL no-role lot mutation'; END IF;
 EXECUTE 'RESET ROLE'; EXECUTE 'SET LOCAL ROLE anon';
 blocked:=false; BEGIN PERFORM public.analytics_report('2026-01-31','2026-02-01'); EXCEPTION WHEN insufficient_privilege THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'FAIL anonymous analytics'; END IF;
 EXECUTE 'RESET ROLE';
 RAISE EXCEPTION 'PASS_ROLLBACK: manufacturing costs/stages, partial/full and duplicate receipt, immutable ranges, inventory snapshots/transitions, Owner-only reentry, historical analytics/UTC dates/zero plates, Operator and anonymous/no-role permissions; fixtures and role changes rolled back.';
END $$;