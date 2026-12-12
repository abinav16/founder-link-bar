-- Profile views were counted by reading every visit StartupBar has ever recorded,
-- which now takes longer than the 8 second limit, so the dashboard got no number.
-- This index holds only visits to /startup/<slug> pages, keyed by page and time.
create index if not exists impressions_profile_views_idx
  on public.impressions (split_part(path, '?', 1), created_at)
  where shown_startup_id = '0d2db708-f4e9-4b77-bd83-c446826c76b1'::uuid
    and path like '/startup/%';

-- Same result as before, written so the index above can answer it.
create or replace function public.public_startup_profile_views(_startup_id uuid, _since timestamptz default null)
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select count(*)
  from public.impressions i
  where i.shown_startup_id = '0d2db708-f4e9-4b77-bd83-c446826c76b1'::uuid
    and i.path like '/startup/%'
    and split_part(i.path, '?', 1) = (select '/startup/' || s.slug from public.startups s where s.id = _startup_id)
    and i.created_at >= coalesce(_since, '-infinity'::timestamptz)
$$;

revoke all on function public.public_startup_profile_views(uuid, timestamptz) from public, anon;
grant execute on function public.public_startup_profile_views(uuid, timestamptz) to authenticated;
grant execute on function public.public_startup_profile_views(uuid, timestamptz) to service_role;
