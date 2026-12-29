import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { FROM } from "./delivery.ts";
import { findBar, isAppStore } from "./find-bar.ts";
import { emailLink } from "./unsubscribe.ts";
import { reachableFounder } from "./founder.ts";
import { pausedEmail } from "./pause-email.ts";

export const PAUSE_AFTER_DAYS = 20;

type Candidate = { id: string; name: string; website_url: string; user_id: string | null; widget_last_page_url: string | null };

export async function pauseMissingBars(admin: SupabaseClient, resendKey: string) {
  const { data: released, error: releaseError } = await admin.rpc("widget_pause_release");
  if (releaseError) throw releaseError;
  const { data, error } = await admin.rpc("widget_pause_candidates", { _days: PAUSE_AFTER_DAYS });
  if (error) throw error;

  const result = { released: Number(released) || 0, paused: [] as string[], unreadable: [] as string[], emailed: 0 };
  for (const s of (data ?? []) as Candidate[]) {
    if (isAppStore(s.website_url)) continue;
    const state = await findBar(s.website_url, s.widget_last_page_url);
    if (state === "unknown") result.unreadable.push(s.name);
    if (state !== "missing" && state !== "switched_off") continue;

    // The insert is the claim: a second run at the same time fails here and sends nothing.
    const { error: claimError } = await admin.from("widget_pauses").insert({ startup_id: s.id, reason: state });
    if (claimError) continue;
    result.paused.push(s.name);
    try {
      if (await tellFounder(admin, resendKey, s, state)) result.emailed++;
    } catch (e) { console.error("Pause email failed", s.id, e); }
    await new Promise((r) => setTimeout(r, 600));
  }
  return result;
}

async function tellFounder(admin: SupabaseClient, resendKey: string, s: Candidate, state: "missing" | "switched_off"): Promise<boolean> {
  if (!s.user_id) return false;
  const user = await reachableFounder(admin, s.user_id);
  if (!user) return false;
  const { email, firstName } = user;

  const link = await emailLink(admin, email);
  const { subject, html } = pausedEmail({ choicesUrl: link.url, firstName, startupId: s.id, name: s.name, websiteUrl: s.website_url, state });
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": `bar-paused/${s.id}/${new Date().toISOString().slice(0, 10)}` },
    body: JSON.stringify({ from: FROM, to: email, subject, html, headers: link.headers }),
  });
  const body = await res.json().catch(() => null);
  await admin.from("email_send_log").insert({
    template_name: "bar-paused", recipient_email: email, status: res.ok ? "sent" : "failed",
    message_id: res.ok ? body?.id ?? null : null, error_message: res.ok ? null : `Resend ${res.status}`,
  });
  if (res.ok) await admin.from("widget_pauses").update({ notified_at: new Date().toISOString() }).eq("startup_id", s.id);
  return res.ok;
}
