revoke execute on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated; grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
