-- What each person chose to receive. No row means the defaults below.
-- News is opt in: it stays off until the person turns it on themselves.
-- suppressed_emails still wins over everything here (unsubscribed, bounced).
CREATE TABLE IF NOT EXISTS public.email_preferences (
  email text PRIMARY KEY CHECK (email = lower(email)),
  weekly_stats boolean NOT NULL DEFAULT true,
  bar_alerts boolean NOT NULL DEFAULT true,
  news boolean NOT NULL DEFAULT false,
  -- Proof of consent: when, and where, they said yes.
  news_opted_in_at timestamptz,
  news_opted_in_source text CHECK (news_opted_in_source IN ('apply', 'account', 'email_link')),
  news_opted_out_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT news_needs_consent CHECK (NOT news OR (news_opted_in_at IS NOT NULL AND news_opted_in_source IS NOT NULL))
);
ALTER TABLE public.email_preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_preferences FROM anon, authenticated;
GRANT ALL ON public.email_preferences TO service_role;
