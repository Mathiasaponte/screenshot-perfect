-- Physical code and lot test. Always rolls back; expected output contains no "BAD".
DO $$
DECLARE lot uuid; r text:=''; n integer; received timestamptz;
BEGIN
 PERFORM set_config('request.jwt.claims',json_build_object('sub','c89c7a5d-6482-4836-9c44-13d2f7fd3fb4','role','authenticated')::text,true);
 lot:=reserve_plate_lot('9999100',2);
 SELECT count(*) INTO n FROM devices WHERE lot_id=lot AND physical_code IN ('9999100','9999101'); r:=r||'seven_digit_lot='||n||'; ';
 BEGIN PERFORM reserve_plate_lot('9999100',1); r:=r||'duplicate_lot=BAD; '; EXCEPTION WHEN others THEN r:=r||'duplicate_lot=blocked; '; END;
 BEGIN PERFORM import_plates(ARRAY['9999102','9999102']); r:=r||'duplicate_csv=BAD; '; EXCEPTION WHEN others THEN r:=r||'duplicate_csv=blocked; '; END;
 SELECT count(*) INTO n FROM devices WHERE physical_code='9999102'; r:=r||'atomic_rollback='||n||'; ';
 PERFORM import_plates(ARRAY['9999102','000002']);
 SELECT count(*) INTO n FROM devices WHERE physical_code IN ('9999102','000002') AND received_at IS NOT NULL; r:=r||'csv_inserted='||n||'; ';
 BEGIN INSERT INTO devices(device_type,physical_code) VALUES('NFC + QR','000002'); r:=r||'duplicate_existing=BAD; '; EXCEPTION WHEN others THEN r:=r||'duplicate_existing=blocked; '; END;
 BEGIN INSERT INTO devices(device_type,physical_code) VALUES('NFC + QR','000000'); r:=r||'zero_code=BAD; '; EXCEPTION WHEN others THEN r:=r||'zero_code=blocked; '; END;
 BEGIN INSERT INTO devices(device_type) VALUES('NFC + QR'); r:=r||'missing_code=BAD; '; EXCEPTION WHEN others THEN r:=r||'missing_code=blocked; '; END;
 BEGIN UPDATE devices SET physical_code='000003' WHERE physical_code='000002'; r:=r||'immutable_code=BAD; '; EXCEPTION WHEN others THEN r:=r||'immutable_code=blocked; '; END;
 PERFORM mark_plate_received((SELECT id FROM devices WHERE physical_code='9999100'));
 SELECT received_at INTO received FROM devices WHERE physical_code='9999100'; r:=r||'received='||(received IS NOT NULL)||'; ';
 PERFORM set_config('request.jwt.claims',json_build_object('sub','00000000-0000-0000-0000-000000000001','role','authenticated')::text,true);
 BEGIN PERFORM reserve_plate_lot('9999200',1); r:=r||'no_role=BAD; '; EXCEPTION WHEN others THEN r:=r||'no_role=blocked; '; END;
 RAISE EXCEPTION 'RESULT: %',r;
END $$;
