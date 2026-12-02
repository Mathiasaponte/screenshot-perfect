REVOKE ALL ON public.change_requests, public.device_assignments FROM anon, authenticated;
GRANT SELECT ON public.change_requests, public.device_assignments TO authenticated;
GRANT ALL ON public.change_requests, public.device_assignments TO service_role;