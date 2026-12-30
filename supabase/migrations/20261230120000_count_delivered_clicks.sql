-- Counts one real click toward the startup's oldest open click pack, and
-- finishes the pack on its last click. Only the click route calls this, after
-- its bot checks, so nobody can use up a founder's pack from a browser.
CREATE OR REPLACE FUNCTION public.record_delivered_click(_startup_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  UPDATE public.click_boosts b SET
    clicks_delivered = b.clicks_delivered + 1,
    status = CASE WHEN b.clicks_delivered + 1 >= b.clicks_purchased THEN 'completed' ELSE 'active' END,
    activated_at = coalesce(b.activated_at, now()),
    completed_at = CASE WHEN b.clicks_delivered + 1 >= b.clicks_purchased THEN now() END
  WHERE b.id = (
    SELECT o.id FROM public.click_boosts o
    JOIN public.startups s ON s.id = o.startup_id
    WHERE o.startup_id = _startup_id AND s.status = 'approved'
      AND o.status IN ('paid', 'active') AND o.clicks_delivered < o.clicks_purchased
    ORDER BY o.created_at, o.id
    LIMIT 1
    FOR UPDATE OF o
  );
  RETURN FOUND;
END;
$function$;
REVOKE ALL ON FUNCTION public.record_delivered_click(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_delivered_click(uuid) TO service_role;

-- Which startups have a click pack running, so their listing is highlighted.
CREATE OR REPLACE FUNCTION public.boosted_startup_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT DISTINCT b.startup_id
  FROM public.click_boosts b
  JOIN public.startups s ON s.id = b.startup_id
  WHERE s.status = 'approved' AND b.status IN ('paid', 'active') AND b.clicks_delivered < b.clicks_purchased;
$function$;
REVOKE ALL ON FUNCTION public.boosted_startup_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.boosted_startup_ids() TO anon, authenticated, service_role;
