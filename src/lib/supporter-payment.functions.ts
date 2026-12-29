import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { subscriptionTerm } from "../../supabase/functions/create-dodo-checkout/supporter-plan";
import { SUPPORTER_PRICES_USD, type SupporterPlanTerm } from "./supporter";
import { nextSupporterPaymentUsd, type SupporterDiscount } from "./supporter-payment";

/** Next charge for the signed-in owner's Supporter plan, read from Dodo. Null when it can't be confirmed. */
export const getNextSupporterPayment = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { startupId: string }) => ({ startupId: String(i?.startupId ?? "") }))
  .handler(async ({ data, context }): Promise<{ usd: number; thenFull: boolean; term: SupporterPlanTerm } | null> => {
    const apiKey = process.env["DODO_PAYMENTS_API_KEY"];
    if (!apiKey) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("startups").select("supporter_subscription_id")
      .eq("id", data.startupId).eq("user_id", context.userId).maybeSingle();
    const subscriptionId = (row as { supporter_subscription_id?: string | null } | null)?.supporter_subscription_id;
    if (!subscriptionId) return null;
    try {
      const res = await fetch(`https://live.dodopayments.com/subscriptions/${encodeURIComponent(subscriptionId)}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) { console.error("[supporter] next payment lookup", res.status); return null; }
      const sub = await res.json() as { discounts?: SupporterDiscount[] | null; discount_id?: string | null; metadata?: { term?: unknown } | null; payment_frequency_interval?: string };
      // An older reply can name a discount without its details.
      if (!sub.discounts?.length && sub.discount_id) return null;
      const term = subscriptionTerm(sub);
      const next = term && nextSupporterPaymentUsd(SUPPORTER_PRICES_USD[term], sub.discounts);
      return next && { ...next, term };
    } catch (e) {
      console.error("[supporter] next payment lookup", e instanceof Error ? e.message : e);
      return null;
    }
  });
