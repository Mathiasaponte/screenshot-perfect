-- Database scenario test for inventory rules. Runs as the owner via JWT claims and always rolls back
-- (the final RAISE aborts the transaction), so no data is kept. Expected output: no "BAD" entries.
DO $$
DECLARE b uuid; br uuid; dv uuid; r text := ''; st text; n int; ok boolean;
BEGIN
 PERFORM set_config('request.jwt.claims', json_build_object('sub','c89c7a5d-6482-4836-9c44-13d2f7fd3fb4','role','authenticated')::text, true);
 INSERT INTO businesses(name) VALUES('ZZ test') RETURNING id INTO b;
 INSERT INTO branches(business_id,name) VALUES(b,'ZZ br') RETURNING id INTO br;
 INSERT INTO devices(device_type) VALUES('NFC') RETURNING id INTO dv;
 BEGIN UPDATE devices SET status='activo' WHERE id=dv; r:=r||'direct_update=BAD; '; EXCEPTION WHEN others THEN r:=r||'direct_update=blocked; '; END;
 BEGIN INSERT INTO devices(device_type,status) VALUES('NFC','activo'); r:=r||'insert_active=BAD; '; EXCEPTION WHEN others THEN r:=r||'insert_active=blocked; '; END;
 BEGIN PERFORM record_inventory_movement(dv,'instalacion'); r:=r||'install_unassigned=BAD; '; EXCEPTION WHEN others THEN r:=r||'install_unassigned=rejected; '; END;
 PERFORM record_inventory_movement(dv,'asignacion',b,br);
 PERFORM record_inventory_movement(dv,'instalacion');
 PERFORM record_inventory_movement(dv,'mantenimiento');
 PERFORM record_inventory_movement(dv,'devolucion');
 SELECT (business_id IS NULL AND branch_id IS NULL AND installed_at IS NULL AND status='disponible') INTO ok FROM devices WHERE id=dv; r:=r||'return_clears='||ok||'; ';
 PERFORM record_inventory_movement(dv,'salida');
 BEGIN PERFORM record_inventory_movement(dv,'instalacion',b,br); r:=r||'install_written_off=BAD; '; EXCEPTION WHEN others THEN r:=r||'install_written_off=blocked; '; END;
 PERFORM record_inventory_movement(dv,'entrada');
 SELECT string_agg(movement_type,',' ORDER BY created_at, movement_type), count(*) INTO st, n FROM inventory_movements WHERE device_id=dv;
 r:=r||'movements('||n||')='||st||'; ';  -- expect 7: initial entrada + six movements, no duplicates
 INSERT INTO device_events(device_id,event_type,occurred_at) VALUES(dv,'redirect',now()-interval '400 days');
 SELECT (d->>'total')::int INTO n FROM jsonb_array_elements(device_activity()->'devices') d WHERE d->>'device_id'=dv::text;
 r:=r||'old_event_counted='||n;
 PERFORM set_config('request.jwt.claims', json_build_object('sub','00000000-0000-0000-0000-000000000001','role','authenticated')::text, true);
 BEGIN PERFORM record_inventory_movement(dv,'salida'); r:=r||'; no_role=BAD'; EXCEPTION WHEN others THEN r:=r||'; no_role=blocked'; END;
 RAISE EXCEPTION 'RESULT: %', r;
END $$;
