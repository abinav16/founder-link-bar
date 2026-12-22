-- Everyone turned away from /admin, so the owner can see who tried and from where.
-- Only the server can read or write this. No internet address is stored, only a
-- scrambled key that lets repeat tries by the same visitor be counted together.
CREATE TABLE IF NOT EXISTS public.admin_access_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_key text NOT NULL,
  email text,
  country text,
  region text,
  city text,
  device text,
  os text,
  browser text,
  tries integer NOT NULL DEFAULT 1,
  first_at timestamptz NOT NULL DEFAULT now(),
  last_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_access_attempts_last_at_idx ON public.admin_access_attempts (last_at DESC);
ALTER TABLE public.admin_access_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_access_attempts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.admin_access_attempts TO service_role;

-- Repeat tries within an hour raise the count on one row. New rows stop at 200
-- an hour, so nobody can flood the table, and rows go after 90 days.
CREATE OR REPLACE FUNCTION public.record_admin_attempt(
  _visitor_key text, _email text, _country text, _region text, _city text,
  _device text, _os text, _browser text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  UPDATE public.admin_access_attempts a SET tries = a.tries + 1, last_at = now()
  WHERE a.id = (
    SELECT b.id FROM public.admin_access_attempts b
    WHERE b.visitor_key = _visitor_key AND b.email IS NOT DISTINCT FROM _email
      AND b.last_at > now() - interval '1 hour'
    ORDER BY b.last_at DESC LIMIT 1
  );
  IF FOUND THEN RETURN; END IF;

  DELETE FROM public.admin_access_attempts WHERE last_at < now() - interval '90 days';
  IF (SELECT count(*) FROM public.admin_access_attempts WHERE first_at > now() - interval '1 hour') >= 200 THEN RETURN; END IF;

  INSERT INTO public.admin_access_attempts (visitor_key, email, country, region, city, device, os, browser)
  VALUES (_visitor_key, _email, _country, _region, _city, _device, _os, _browser);
END $$;
REVOKE ALL ON FUNCTION public.record_admin_attempt(text, text, text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_admin_attempt(text, text, text, text, text, text, text, text) TO service_role;
