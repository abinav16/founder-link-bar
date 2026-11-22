import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PIXEL_ID = "7tBzEkRDj3GF2syxMLm9FB";
const FRESH_MS = 15 * 60 * 1000;

/** Server-side ChatGPT Ads signup conversion. Sends only an opaque event ID — no customer data. */
export const reportOpenAIRegistration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { eventId: string; sourceUrl: string }) => {
    if (!/^reg_[0-9a-f]{64}$/.test(input.eventId)) throw new Error("Invalid event");
    const url = new URL(input.sourceUrl);
    if (!/(^|\.)startupbar\.co$|lovable\.app$|localhost$/.test(url.hostname)) throw new Error("Invalid source");
    return { eventId: input.eventId, sourceUrl: `${url.origin}${url.pathname}` };
  })
  .handler(async ({ data, context }) => {
    const key = process.env["Conversion_key"];
    if (!key) return { sent: false };
    const { data: userData } = await context.supabase.auth.getUser();
    const created = userData.user?.created_at ? Date.parse(userData.user.created_at) : 0;
    if (!created || Date.now() - created > FRESH_MS) return { sent: false }; // only genuinely new accounts
    // Event ID must match the browser's derivation so retries and the pixel deduplicate.
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`startupbar:registration:${context.userId}`));
    const expected = `reg_${Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("")}`;
    if (expected !== data.eventId) return { sent: false };
    try {
      const res = await fetch(`https://bzr.openai.com/v1/events?pid=${PIXEL_ID}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ validate_only: false, events: [{
          id: data.eventId, type: "registration_completed", timestamp_ms: Date.now(),
          source_url: data.sourceUrl, action_source: "web", data: { type: "customer_action" },
        }] }),
      });
      if (!res.ok) console.error("OpenAI conversion failed", res.status, (await res.text()).slice(0, 300));
      return { sent: res.ok };
    } catch (e) {
      console.error("OpenAI conversion error", e);
      return { sent: false };
    }
  });
