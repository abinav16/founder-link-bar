import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { FROM, appEmailCc } from "./delivery.ts";
import { findBar } from "./find-bar.ts";
import { reachableFounder } from "./founder.ts";
import { emailLink } from "./unsubscribe.ts";
import { reminderEmail } from "./reminder-email.ts";
import { FIRST_AFTER_DAYS, STOP_AFTER_DAYS, reminderDue } from "./reminder-schedule.ts";

const TEMPLATE = "bar-reminder";
const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 3600_000).toISOString();

/** Founders who applied but whose bar never showed up get a friendly note with their code. */
export async function remindWaitingFounders(admin: SupabaseClient, resendKey: string) {
  const result = { reminded: [] as string[], alreadyThere: [] as string[] };
  const { data, error } = await admin.from("startups")
    .select("id, name, website_url, user_id, created_at, membership_mode, banned")
    .eq("status", "pending").is("widget_last_heartbeat_at", null)
    .gte("created_at", daysAgo(STOP_AFTER_DAYS)).lte("created_at", daysAgo(FIRST_AFTER_DAYS))
    .order("created_at", { ascending: true }).limit(40);
  if (error) throw error;

  for (const s of data ?? []) {
    if (!s.user_id || s.banned || s.membership_mode === "supporter") continue;
    const { data: sent, error: sentError } = await admin.from("email_send_log").select("created_at")
      .eq("template_name", TEMPLATE).contains("metadata", { startup_id: s.id });
    if (sentError) continue;
    const round = reminderDue(s.created_at, (sent ?? []).map((r: { created_at: string }) => r.created_at), Date.now());
    if (!round) continue;
    // Only write when we could read the site and the bar really isn't running.
    const state = await findBar(s.website_url, null);
    if (state === "present") result.alreadyThere.push(s.name);
    if (state !== "missing" && state !== "switched_off") continue;
    const founder = await reachableFounder(admin, s.user_id);
    if (!founder) continue;

    // Logged before sending, so a crash can never lead to a second copy.
    const { data: row, error: claimError } = await admin.from("email_send_log")
      .insert({ template_name: TEMPLATE, recipient_email: founder.email, status: "pending", metadata: { startup_id: s.id, round } }).select("id").single();
    if (claimError) continue;
    try {
      const link = await emailLink(admin, founder.email);
      const { subject, html } = reminderEmail({ choicesUrl: link.url, firstName: founder.firstName, startupId: s.id, name: s.name, switchedOff: state === "switched_off", last: round === 2 });
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": `${TEMPLATE}/${s.id}/${round}` },
        body: JSON.stringify({ from: FROM, to: founder.email, ...appEmailCc(founder.email), subject, html, headers: link.headers }),
      });
      const body = await res.json().catch(() => null);
      await admin.from("email_send_log").update({ status: res.ok ? "sent" : "failed", message_id: res.ok ? body?.id ?? null : null, error_message: res.ok ? null : `Resend ${res.status}` }).eq("id", row.id);
      if (res.ok) result.reminded.push(s.name);
    } catch (e) { console.error("Bar reminder failed", s.id, e); }
    await new Promise((r) => setTimeout(r, 600));
  }
  return result;
}
