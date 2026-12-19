import { isEmailTopic } from "./email-preferences";

const REASONS = new Set(["too_many_emails", "not_relevant", "never_signed_up", "no_longer_interested", "content_quality", "other"]);

async function addressFor(token: string) {
  const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await admin.from("email_unsubscribe_tokens").select("email").eq("token", token).maybeSingle();
  if (error) throw error;
  return { admin, email: data?.email.toLowerCase() ?? null };
}

const failed = (e: unknown, headers: HeadersInit) => {
  console.error("Email preferences request failed", e);
  return Response.json({ error: "Please try again in a moment." }, { status: 500, headers });
};

/** What this address receives right now. */
export async function unsubscribeGet(rawToken: string, headers: HeadersInit): Promise<Response> {
  const token = rawToken.trim();
  if (!token) return Response.json({ error: "Missing token" }, { status: 400, headers });
  try {
    const { admin, email } = await addressFor(token);
    if (!email) return Response.json({ error: "Invalid token" }, { status: 404, headers });
    const { loadEmailPreferences } = await import("./email-preferences.server");
    return Response.json(await loadEmailPreferences(admin, email), { headers });
  } catch (e) { return failed(e, headers); }
}

/**
 * Changes what this address receives. With no readable body it unsubscribes
 * from everything: that is what Gmail and Apple Mail send for one click.
 */
export async function unsubscribePost(request: Request, rawToken: string, headers: HeadersInit): Promise<Response> {
  const token = rawToken.trim();
  if (!token) return Response.json({ error: "Missing token" }, { status: 400, headers });
  const parsed: unknown = await request.json().catch(() => null);
  const body = (parsed && typeof parsed === "object" ? parsed : {}) as Record<string, unknown>;
  try {
    const { admin, email } = await addressFor(token);
    if (!email) return Response.json({ error: "Invalid token" }, { status: 404, headers });
    const { setEmailTopic, stopAllEmails } = await import("./email-preferences.server");

    if (body.action === "set") {
      if (!isEmailTopic(body.topic) || typeof body.on !== "boolean") return Response.json({ error: "Invalid choice" }, { status: 400, headers });
      return Response.json(await setEmailTopic(admin, email, body.topic, body.on, "email_link"), { headers });
    }

    // A page opened before this version: "resubscribe" meant the weekly email.
    if (new URL(request.url).searchParams.get("action") === "resubscribe") return Response.json({ ...(await setEmailTopic(admin, email, "weekly_stats", true, "email_link")), unsubscribed: false }, { headers });

    if (body.action === "reason") {
      const code = typeof body.reason === "string" && REASONS.has(body.reason) ? body.reason : "unspecified";
      const details = typeof body.details === "string" ? body.details.trim().slice(0, 500) : "";
      const { error } = await admin.from("suppressed_emails")
        .update({ metadata: { source: "user_one_click", reason_code: code, details: details || null, submitted_at: new Date().toISOString() } })
        .eq("email", email).eq("reason", "unsubscribe");
      if (error) throw error;
      return Response.json({ ok: true }, { headers });
    }

    const after = await stopAllEmails(admin, email, { source: "user_one_click", token_hint: token.slice(0, 6), reason_code: "unspecified" });
    await admin.from("email_unsubscribe_tokens").update({ used_at: new Date().toISOString() }).eq("token", token);
    return Response.json(after, { headers });
  } catch (e) { return failed(e, headers); }
}
