-- What's new on StartupBar. The owner adds these in admin, and the assistant
-- connector reads them live, so sharing news needs no code change or publish.
CREATE TABLE IF NOT EXISTS public.product_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 80),
  detail text NOT NULL CHECK (char_length(detail) BETWEEN 3 AND 240),
  url text CHECK (url ~ '^https://startupbar\.co(/|$)' AND char_length(url) <= 200),
  published_on date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS product_updates_day_title_idx ON public.product_updates (published_on, title);
ALTER TABLE public.product_updates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_updates FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.product_updates TO anon, authenticated;
GRANT INSERT, DELETE ON public.product_updates TO authenticated;
GRANT ALL ON public.product_updates TO service_role;

DROP POLICY IF EXISTS "Anyone can read updates" ON public.product_updates;
CREATE POLICY "Anyone can read updates" ON public.product_updates FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admin can add updates" ON public.product_updates;
CREATE POLICY "Admin can add updates" ON public.product_updates FOR INSERT TO authenticated
  WITH CHECK (COALESCE(auth.jwt() ->> 'email', '') = 'danielabinav16@gmail.com');
DROP POLICY IF EXISTS "Admin can remove updates" ON public.product_updates;
CREATE POLICY "Admin can remove updates" ON public.product_updates FOR DELETE TO authenticated
  USING (COALESCE(auth.jwt() ->> 'email', '') = 'danielabinav16@gmail.com');

INSERT INTO public.product_updates (published_on, title, detail, url) VALUES
  ('2026-12-23', 'Supporters are seen more', 'Supporters now get a top share of the bar across the network, and are highlighted everywhere startups are listed.', 'https://startupbar.co/pricing'),
  ('2026-12-22', 'Sign in with a one-time code', 'Get a code by email instead of using a password. Forgotten passwords can be reset too.', 'https://startupbar.co/auth'),
  ('2026-12-22', 'Try a campaign before signing in', 'Add your artwork and see your ad in place first, then sign in when you want to book it.', 'https://startupbar.co/advertise/new'),
  ('2026-12-18', 'Submit first, add the bar later', 'Send your startup for review on the website now, and add the one line of code afterwards.', 'https://startupbar.co/apply')
ON CONFLICT DO NOTHING;
