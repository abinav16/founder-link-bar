import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Always the signed in person's own address; nothing from the browser decides whose choices change. */
async function myAddress(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (error || !data.user?.email) throw new Error("We couldn't find your email address.");
  return { admin: supabaseAdmin, email: data.user.email };
}

export const getMyEmailPreferences = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { admin, email } = await myAddress(context.userId);
    const { loadEmailPreferences } = await import("./email-preferences.server");
    return loadEmailPreferences(admin, email);
  });

export const setMyEmailTopic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ topic: z.enum(["weekly_stats", "bar_alerts", "news"]), on: z.boolean(), source: z.enum(["apply", "account"]) }))
  .handler(async ({ context, data }) => {
    const { admin, email } = await myAddress(context.userId);
    const { setEmailTopic } = await import("./email-preferences.server");
    return setEmailTopic(admin, email, data.topic, data.on, data.source);
  });

export const stopMyEmails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { admin, email } = await myAddress(context.userId);
    const { stopAllEmails } = await import("./email-preferences.server");
    return stopAllEmails(admin, email, { source: "account", reason_code: "unspecified" });
  });
