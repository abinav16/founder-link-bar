-- Pause recommendations for startups whose bar has been gone for 20 days.
-- A row here means "paused". The daily job adds rows only after a scan confirms
-- the code is missing; the pause lifts by itself the moment the bar is seen again.
CREATE TABLE IF NOT EXISTS public.widget_pauses (
  startup_id uuid PRIMARY KEY REFERENCES public.startups(id) ON DELETE CASCADE,
  paused_at timestamptz NOT NULL DEFAULT now(),
  reason text NOT NULL CHECK (reason IN ('missing', 'switched_off')),
  notified_at timestamptz
);
ALTER TABLE public.widget_pauses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.widget_pauses FROM anon, authenticated;
GRANT ALL ON public.widget_pauses TO service_role;

-- Never pause supporters (they pay to go without the bar) or anyone with
-- paid clicks or a paid featured spot still running.
CREATE OR REPLACE FUNCTION public.widget_pause_exempt(_startup_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT _startup_id = '0d2db708-f4e9-4b77-bd83-c446826c76b1'::uuid
    OR EXISTS (SELECT 1 FROM public.startups s WHERE s.id = _startup_id
                 AND s.membership_mode = 'supporter' AND s.supporter_until > now())
    OR EXISTS (SELECT 1 FROM public.click_boosts b WHERE b.startup_id = _startup_id
                 AND b.status IN ('paid', 'active') AND b.clicks_delivered < b.clicks_purchased)
    OR EXISTS (SELECT 1 FROM public.featured_slots f WHERE f.startup_id = _startup_id
                 AND f.status = 'active' AND f.expires_at > now());
$$;

-- The bar reports in by heartbeat, or by showing another startup to a visitor.
CREATE OR REPLACE FUNCTION public.widget_seen_since(_startup_id uuid, _since timestamptz)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.startups s WHERE s.id = _startup_id AND s.widget_last_heartbeat_at > _since)
    OR EXISTS (SELECT 1 FROM public.impressions i WHERE i.host_startup_id = _startup_id AND i.created_at > _since);
$$;

CREATE OR REPLACE FUNCTION public.widget_pause_candidates(_days integer DEFAULT 20)
RETURNS TABLE(id uuid, name text, website_url text, user_id uuid, widget_last_page_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT s.id, s.name, s.website_url, s.user_id, s.widget_last_page_url
  FROM public.startups s
  WHERE s.status = 'approved' AND NOT s.banned
    AND COALESCE((SELECT max(e.created_at) FROM public.application_events e
                  WHERE e.startup_id = s.id AND e.event_type = 'approved'), s.created_at)
        < now() - make_interval(days => _days)
    AND NOT EXISTS (SELECT 1 FROM public.widget_pauses w WHERE w.startup_id = s.id)
    AND NOT public.widget_seen_since(s.id, now() - make_interval(days => _days))
    AND NOT public.widget_pause_exempt(s.id)
  LIMIT 20;
$$;

-- Clears pauses that no longer apply, so a later pause starts fresh.
CREATE OR REPLACE FUNCTION public.widget_pause_release()
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH gone AS (
    DELETE FROM public.widget_pauses w
    WHERE public.widget_seen_since(w.startup_id, w.paused_at)
       OR public.widget_pause_exempt(w.startup_id)
       OR NOT EXISTS (SELECT 1 FROM public.startups s WHERE s.id = w.startup_id AND s.status = 'approved')
    RETURNING 1
  ) SELECT count(*)::integer FROM gone;
$$;

REVOKE ALL ON FUNCTION public.widget_pause_exempt(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.widget_seen_since(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.widget_pause_candidates(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.widget_pause_release() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.widget_pause_candidates(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.widget_pause_release() TO service_role;

-- Same weights as before, plus 0 for a startup that is paused right now.
CREATE OR REPLACE FUNCTION public.widget_pick_weights()
 RETURNS TABLE(startup_id uuid, weight double precision)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH given AS (
    SELECT s.id,
           (s.membership_mode = 'supporter'
             AND s.supporter_until IS NOT NULL
             AND s.supporter_until > now()) AS supporter,
           COALESCE(SUM(sd.impressions_given), 0)::double precision AS g
    FROM public.startups s
    LEFT JOIN public.startup_stats_daily sd
      ON sd.startup_id = s.id
     AND sd.date > (now() AT TIME ZONE 'UTC')::date - interval '7 days'
    WHERE s.status = 'approved'
    GROUP BY s.id, s.membership_mode, s.supporter_until
  ),
  avg_g AS (
    SELECT GREATEST(AVG(g) FILTER (WHERE NOT supporter), 1.0) AS a FROM given
  ),
  paused AS (
    SELECT w.startup_id FROM public.widget_pauses w
    WHERE NOT public.widget_seen_since(w.startup_id, w.paused_at)
      AND NOT public.widget_pause_exempt(w.startup_id)
  )
  SELECT given.id,
         CASE WHEN given.id IN (SELECT p.startup_id FROM paused p) THEN 0.0
              WHEN given.supporter THEN 2.0
              ELSE LEAST(4.0, GREATEST(1.0, 1.0 + (given.g / avg_g.a)))
         END
  FROM given, avg_g;
$function$;
