-- Supporter is now $19 a month or $149 a year. The complimentary newsletter
-- spot comes with the yearly plan only. Same check as before, with the floor at
-- 7450 cents (half a year, for an offer), which no monthly payment reaches.
CREATE OR REPLACE FUNCTION public.grant_supporter_newsletter(_startup_id uuid, _user_id uuid, _subscription_id text, _payment_id text, _amount_cents integer, _currency text, _notification jsonb DEFAULT NULL::jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE granted uuid; copy_email text; copy_payload jsonb;
BEGIN
 IF coalesce(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'forbidden'; END IF;
 IF _amount_cents < 7450 OR _currency <> 'USD' OR _payment_id IS NULL OR _subscription_id IS NULL THEN RAISE EXCEPTION 'not a paid annual charge'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.startups WHERE id=_startup_id AND user_id=_user_id AND supporter_subscription_id=_subscription_id AND membership_mode='supporter') THEN RAISE EXCEPTION 'membership mismatch'; END IF;
 INSERT INTO public.supporter_newsletter_entitlements(startup_id,user_id,subscription_id,payment_id,amount_cents,currency)
 VALUES (_startup_id,_user_id,_subscription_id,_payment_id,_amount_cents,_currency) ON CONFLICT DO NOTHING RETURNING id INTO granted;
 IF granted IS NOT NULL AND _notification IS NOT NULL THEN
  PERFORM public.enqueue_email('transactional_emails', _notification - 'cc');
  copy_email := _notification->>'cc';
  IF copy_email IS NOT NULL AND copy_email <> _notification->>'to' THEN
   copy_payload := (_notification - 'cc') || jsonb_build_object('to',copy_email,'message_id',(_notification->>'message_id') || '/copy','idempotency_key',(_notification->>'idempotency_key') || '/copy');
   PERFORM public.enqueue_email('transactional_emails',copy_payload);
  END IF;
 END IF;
 RETURN granted IS NOT NULL;
END $function$;

-- How often the Supporter card in the blog is seen and clicked, one row a
-- day per startup. Kept apart from bar views so the two can be compared.
CREATE TABLE IF NOT EXISTS public.supporter_card_daily (
  startup_id uuid NOT NULL REFERENCES public.startups(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT current_date,
  views integer NOT NULL DEFAULT 0,
  clicks integer NOT NULL DEFAULT 0,
  PRIMARY KEY (startup_id, day)
);
ALTER TABLE public.supporter_card_daily ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.supporter_card_daily FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.supporter_card_daily TO service_role;

CREATE OR REPLACE FUNCTION public.record_supporter_card(_startup_id uuid, _click boolean)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 INSERT INTO public.supporter_card_daily AS c (startup_id, views, clicks)
 SELECT s.id, CASE WHEN _click THEN 0 ELSE 1 END, CASE WHEN _click THEN 1 ELSE 0 END
 FROM public.startups s
 WHERE s.id = _startup_id AND s.status = 'approved' AND s.membership_mode = 'supporter' AND s.supporter_until > now()
 ON CONFLICT (startup_id, day) DO UPDATE SET views = c.views + EXCLUDED.views, clicks = c.clicks + EXCLUDED.clicks;
$function$;
REVOKE ALL ON FUNCTION public.record_supporter_card(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_supporter_card(uuid, boolean) TO service_role;

INSERT INTO public.product_updates (published_on, title, detail, url) VALUES
  ('2027-01-02', 'Supporter from $19 a month', 'Be listed across the network with no bar on your own site. Pay $19 a month or $149 a year. There are 5 spots.', 'https://startupbar.co/pricing')
ON CONFLICT DO NOTHING;
