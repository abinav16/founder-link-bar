-- Startups can add their App Store and Google Play links.
-- An app without a website uses its store link as its website_url.
ALTER TABLE public.startups
  ADD COLUMN IF NOT EXISTS app_store_url text,
  ADD COLUMN IF NOT EXISTS play_store_url text;
ALTER TABLE public.startups
  ADD CONSTRAINT startups_app_store_url_valid CHECK (app_store_url ~ '^https://apps\.apple\.com/([a-z]{2}/)?app/id[0-9]+$'),
  ADD CONSTRAINT startups_play_store_url_valid CHECK (play_store_url ~ '^https://play\.google\.com/store/apps/details\?id=[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$');
GRANT SELECT (app_store_url, play_store_url) ON public.startups TO anon, authenticated;

-- A signed-in person could add a listing that was already approved or already a
-- Supporter by calling the API directly. Listings they add now always start as
-- a plain application; approval and payment set the rest afterwards.
CREATE OR REPLACE FUNCTION public.startups_guard_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  NEW.status := 'pending';
  NEW.banned := false;
  NEW.sponsored := false;
  NEW.strike_count := 0;
  NEW.warned_at := NULL;
  NEW.warn_expires_at := NULL;
  NEW.rejection_reason := NULL;
  NEW.slug := NULL;
  NEW.edit_status := 'none';
  NEW.membership_mode := 'widget';
  NEW.supporter_until := NULL;
  NEW.supporter_subscription_id := NULL;
  NEW.supporter_cancel_at_period_end := false;
  NEW.tracking_last_seen_at := NULL;
  NEW.widget_last_heartbeat_at := NULL;
  NEW.widget_currently_visible := NULL;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.startups_guard_insert() FROM PUBLIC, anon, authenticated;
-- Sorts before trg_startups_set_slug, which then fills the slug in.
DROP TRIGGER IF EXISTS startups_guard_insert ON public.startups;
CREATE TRIGGER startups_guard_insert BEFORE INSERT ON public.startups FOR EACH ROW EXECUTE FUNCTION public.startups_guard_insert();

UPDATE public.product_updates
SET published_on = '2026-12-29', detail = 'Be listed across the network with no bar on your own site. Pay $19 a month or $149 a year.'
WHERE title = 'Supporter from $19 a month';
INSERT INTO public.product_updates (published_on, title, detail, url) VALUES
  ('2026-12-29', 'Apps can join too', 'Add your App Store and Google Play links. On a phone, the bar opens the right store. An app without a website can join as a Supporter.', 'https://startupbar.co/apply')
ON CONFLICT DO NOTHING;
