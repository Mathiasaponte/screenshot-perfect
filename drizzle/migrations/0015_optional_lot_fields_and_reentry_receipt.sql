CREATE OR REPLACE FUNCTION public.save_lot_details(_lot_id uuid,_supplier text,_cost_total numeric DEFAULT NULL,_ordered_on date DEFAULT NULL,_production_due_on date DEFAULT NULL,_shipped_on date DEFAULT NULL,_status text DEFAULT 'reservado',_notes text DEFAULT '',_documentation jsonb DEFAULT '[]'::jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.is_internal() THEN RAISE EXCEPTION 'Acceso no autorizado'; END IF;
 PERFORM set_config('app.lot_write','1',true);
 UPDATE public.plate_lots SET supplier=trim(COALESCE(_supplier,'')),cost_total=_cost_total,ordered_on=_ordered_on,production_due_on=_production_due_on,shipped_on=_shipped_on,status=_status,notes=trim(COALESCE(_notes,'')),documentation=COALESCE(_documentation,'[]'::jsonb) WHERE id=_lot_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'El lote no existe'; END IF;
 PERFORM set_config('app.lot_write','',true);
 RETURN _lot_id;
END $$;
DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef('public.record_inventory_movement(uuid,text,uuid,uuid,text,boolean)'::regprocedure) INTO definition;
 definition:=replace(definition,'status=''disponible'',retired_at=NULL,business_id=NULL','status=''disponible'',retired_at=NULL,received_at=COALESCE(received_at,now()),business_id=NULL');
 EXECUTE definition;
END $$;