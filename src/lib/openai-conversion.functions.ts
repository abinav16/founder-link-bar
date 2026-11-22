import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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
    const { data: userData } = await context.supabase.auth.getUser();
    const { sendOpenAIRegistration } = await import("./openai-conversion.server");
    return sendOpenAIRegistration({
      apiKey: process.env["Conversion_key"],
      userId: context.userId,
      createdAt: userData.user?.created_at,
      eventId: data.eventId,
      sourceUrl: data.sourceUrl,
    });
  });
