create function public.msc_clearance_is_admin() returns boolean language sql stable security invoker set search_path='' as $$ select coalesce((select auth.uid()) in ('860dc6da-ef46-49f7-a200-f2d3d23ae49e'::uuid,'54eae43a-e1cf-42e0-9bd8-3a51bc60a857'::uuid),false); $$;
revoke all on function public.msc_clearance_is_admin() from public, anon;
grant execute on function public.msc_clearance_is_admin() to authenticated;
