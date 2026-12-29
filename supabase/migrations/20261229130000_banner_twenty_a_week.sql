-- Banner ads are now $20 a week. The old rule refused anything under $49.
ALTER TABLE public.ad_campaigns DROP CONSTRAINT IF EXISTS ad_campaigns_budget_cents_check;
ALTER TABLE public.ad_campaigns ADD CONSTRAINT ad_campaigns_budget_cents_check CHECK (budget_cents >= 2000 AND budget_cents <= 5000000);
