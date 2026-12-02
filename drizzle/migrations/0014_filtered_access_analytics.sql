CREATE INDEX IF NOT EXISTS events_redirect_time ON public.device_events(occurred_at,business_id) WHERE event_type='redirect';
CREATE OR REPLACE FUNCTION public.analytics_report(_from date,_to date,_business_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
 IF NOT public.is_internal() THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 IF _from IS NULL OR _to IS NULL OR _to<_from THEN RAISE EXCEPTION 'El rango de fechas no es válido'; END IF;
 WITH f AS MATERIALIZED (SELECT e.* FROM public.device_events e WHERE e.event_type='redirect' AND e.occurred_at>=(_from::timestamp AT TIME ZONE 'UTC') AND e.occurred_at<((_to+1)::timestamp AT TIME ZONE 'UTC') AND (_business_id IS NULL OR e.business_id=_business_id)),
 day_counts AS (SELECT (occurred_at AT TIME ZONE 'UTC')::date AS day,count(*) AS total FROM f GROUP BY 1),
 daily AS (SELECT d::date AS day,COALESCE(c.total,0) AS total FROM generate_series(_from::timestamp,_to::timestamp,interval '1 day') d LEFT JOIN day_counts c ON c.day=d::date),
 per_device AS (SELECT d.id AS device_id,COALESCE(d.physical_code,d.internal_code) AS code,d.business_id,d.retired_at,count(f.id) AS total,max(f.occurred_at) AS last FROM public.devices d LEFT JOIN f ON f.device_id=d.id WHERE _business_id IS NULL OR d.business_id=_business_id OR EXISTS(SELECT 1 FROM f x WHERE x.device_id=d.id) GROUP BY d.id)
 SELECT jsonb_build_object(
 'total',(SELECT count(*) FROM public.device_events WHERE event_type='redirect' AND (_business_id IS NULL OR business_id=_business_id)),
 'period',(SELECT count(*) FROM f),'latest',(SELECT max(occurred_at) FROM f),'no_activity',(SELECT count(*) FROM per_device WHERE total=0),
 'daily',(SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY day),'[]') FROM daily x),
 'weekly',(SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY day),'[]') FROM (SELECT date_trunc('week',day)::date AS day,sum(total) AS total FROM daily GROUP BY 1) x),
 'monthly',(SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY day),'[]') FROM (SELECT date_trunc('month',day)::date AS day,sum(total) AS total FROM daily GROUP BY 1) x),
 'by_device',(SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY total DESC,code),'[]') FROM per_device x),
 'by_business',(SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY total DESC,id NULLS LAST),'[]') FROM (SELECT f.business_id AS id,COALESCE(b.name,'Sin establecimiento registrado') AS name,count(*) AS total FROM f LEFT JOIN public.businesses b ON b.id=f.business_id GROUP BY f.business_id,b.name) x),
 'by_branch',(SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY total DESC,id NULLS LAST),'[]') FROM (SELECT f.branch_id AS id,COALESCE(b.name,'Sin sucursal registrada') AS name,count(*) AS total FROM f LEFT JOIN public.branches b ON b.id=f.branch_id GROUP BY f.branch_id,b.name) x),
 'by_lot',(SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY total DESC,id NULLS LAST),'[]') FROM (SELECT d.lot_id AS id,COALESCE(l.code,'Sin lote') AS name,count(*) AS total FROM f JOIN public.devices d ON d.id=f.device_id LEFT JOIN public.plate_lots l ON l.id=d.lot_id GROUP BY d.lot_id,l.code) x)
 ) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.analytics_report(date,date,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.analytics_report(date,date,uuid) TO authenticated,service_role;