import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { SUPPORTER_PRICE_USD } from "./supporter";
import { nextSupporterPaymentUsd, type SupporterDiscount } from "./supporter-payment";

/** Next charge for the signed-in owner's Supporter plan, read from Dodo. Null when it can't be confirmed. */
export const getNextSupporterPayment = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { startupId: string }) => ({ startupId: String(i?.startupId ?? "") }))
  .handler(async ({ data, context }): Promise<{ usd: number; thenFull: boolean } | null> => {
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
      const sub = await res.json() as { discounts?: SupporterDiscount[] | null; discount_id?: string | null };
      // An older reply can name a discount without its details.
      if (!sub.discounts?.length && sub.discount_id) return null;
      return nextSupporterPaymentUsd(SUPPORTER_PRICE_USD, sub.discounts);
    } catch (e) {
      console.error("[supporter] next payment lookup", e instanceof Error ? e.message : e);
      return null;
    }
  });
