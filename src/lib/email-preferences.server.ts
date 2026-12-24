import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { DEFAULT_CHOICES, NO_EMAILS, type ConsentSource, type EmailPreferences, type EmailTopic } from "./email-preferences";

type Admin = SupabaseClient<Database>;

export async function loadEmailPreferences(admin: Admin, address: string): Promise<EmailPreferences> {
  const email = address.trim().toLowerCase();
  const [block, saved] = await Promise.all([
    admin.from("suppressed_emails").select("reason").eq("email", email).maybeSingle(),
    admin.from("email_preferences").select("weekly_stats, bar_alerts, news, news_opted_in_at, news_opted_out_at").eq("email", email).maybeSingle(),
  ]);
  if (block.error) throw block.error;
  if (saved.error) throw saved.error;
  const row = saved.data;
  const newsAnswered = !!(row?.news_opted_in_at || row?.news_opted_out_at);
  if (block.data) return { email, status: block.data.reason === "unsubscribe" ? "stopped" : "undeliverable", choices: NO_EMAILS, newsAnswered };
  return { email, status: "active", choices: row ? { weekly_stats: row.weekly_stats, bar_alerts: row.bar_alerts, news: row.news } : DEFAULT_CHOICES, newsAnswered };
}

export async function setEmailTopic(admin: Admin, address: string, topic: EmailTopic, on: boolean, source: ConsentSource): Promise<EmailPreferences> {
  const before = await loadEmailPreferences(admin, address);
  if (before.status === "undeliverable" || (before.status === "stopped" && !on)) return before;
  const now = new Date().toISOString();
  // After "unsubscribe from everything", turning one on brings back that one only.
  const others = before.status === "stopped" ? NO_EMAILS : {};
  const consent = topic !== "news" ? {} : on ? { news_opted_in_at: now, news_opted_in_source: source } : { news_opted_out_at: now };
  const { error } = await admin.from("email_preferences").upsert(
    { email: before.email, ...others, [topic]: on, ...consent, updated_at: now },
    { onConflict: "email" },
  );
  if (error) throw error;
  if (before.status === "stopped") {
    const { error: liftError } = await admin.from("suppressed_emails").delete().eq("email", before.email).eq("reason", "unsubscribe");
    if (liftError) throw liftError;
  }
  return loadEmailPreferences(admin, before.email);
}

/** Stops every optional email. Also withdraws the news opt in, so it never comes back by itself. */
export async function stopAllEmails(admin: Admin, address: string, metadata: Record<string, string | null>): Promise<EmailPreferences> {
  const email = address.trim().toLowerCase();
  const now = new Date().toISOString();
  // This row is what every sender checks, so it goes first and must succeed.
  const { error } = await admin.from("suppressed_emails").upsert(
    { email, reason: "unsubscribe", metadata: { ...metadata, submitted_at: now } },
    { onConflict: "email", ignoreDuplicates: true },
  );
  if (error) throw error;
  const { error: newsError } = await admin.from("email_preferences").update({ news: false, news_opted_out_at: now, updated_at: now }).eq("email", email).eq("news", true);
  if (newsError) throw newsError;
  return loadEmailPreferences(admin, email);
}
