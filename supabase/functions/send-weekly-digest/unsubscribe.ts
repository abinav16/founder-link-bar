import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

/** The private link where someone chooses their emails without signing in. */
export async function getOrCreateUnsubToken(
  admin: SupabaseClient,
  email: string,
): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const { data: existing } = await admin
    .from("email_unsubscribe_tokens")
    .select("token")
    .eq("email", normalized)
    .maybeSingle();
  if (existing?.token) return existing.token as string;
  const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
  const { data: inserted } = await admin
    .from("email_unsubscribe_tokens")
    .insert({ email: normalized, token })
    .select("token")
    .maybeSingle();
  if (inserted?.token) return inserted.token as string;
  const { data: reread } = await admin
    .from("email_unsubscribe_tokens")
    .select("token")
    .eq("email", normalized)
    .maybeSingle();
  if (!reread?.token) throw new Error('Cannot send without a working unsubscribe link');
  return reread.token as string;
}

export async function emailLink(admin: SupabaseClient, email: string) {
  const url = `https://startupbar.co/u/${await getOrCreateUnsubToken(admin, email)}`;
  return { url, headers: { "List-Unsubscribe": `<${url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } };
}
