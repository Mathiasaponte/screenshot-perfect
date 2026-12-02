CREATE INDEX IF NOT EXISTS events_redirect_device ON public.device_events(device_id,occurred_at) WHERE event_type='redirect';
DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef('public.record_inventory_movement(uuid,text,uuid,uuid,text,boolean)'::regprocedure) INTO definition;
 IF strpos(definition,'_movement<>''entrada'' OR _retire OR')=0 THEN RAISE EXCEPTION 'Missing expected reentry validation'; END IF;
 definition:=replace(definition,'_movement<>''entrada'' OR _retire OR','_movement<>''entrada'' OR _retire IS DISTINCT FROM false OR');
 EXECUTE definition;
 SELECT pg_get_functiondef('public.analytics_report(date,date,uuid)'::regprocedure) INTO definition;
 IF strpos(definition,'max(f.occurred_at) AS last')=0 THEN RAISE EXCEPTION 'Missing expected activity aggregate'; END IF;
 definition:=replace(definition,'max(f.occurred_at) AS last','(SELECT max(e.occurred_at) FROM public.device_events e WHERE e.device_id=d.id AND e.event_type=''redirect'' AND (_business_id IS NULL OR e.business_id=_business_id)) AS last');
 definition:=replace(definition,'''latest'',(SELECT max(occurred_at) FROM f)','''latest'',(SELECT max(occurred_at) FROM public.device_events WHERE event_type=''redirect'' AND (_business_id IS NULL OR business_id=_business_id))');
 EXECUTE definition;
END $$;