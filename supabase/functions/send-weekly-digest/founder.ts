import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

/** The founder's address, or null when we should not write to them about their bar. */
export async function reachableFounder(admin: SupabaseClient, userId: string): Promise<{ email: string; firstName: string } | null> {
  const { data: auth, error: authError } = await admin.auth.admin.getUserById(userId);
  const user = auth?.user as { email?: string; email_confirmed_at?: string; deleted_at?: string; banned_until?: string; is_anonymous?: boolean; user_metadata?: { full_name?: string } } | null | undefined;
  if (authError || !user?.email || !user.email_confirmed_at || user.is_anonymous || user.deleted_at) return null;
  if (user.banned_until && new Date(user.banned_until).getTime() > Date.now()) return null;
  const email = user.email.trim().toLowerCase();
  const { data: blocked, error: blockedError } = await admin.from("suppressed_emails").select("id").eq("email", email).maybeSingle();
  if (blocked || blockedError) return null;
  const { data: choice, error: choiceError } = await admin.from("email_preferences").select("bar_alerts").eq("email", email).maybeSingle();
  if (choiceError || choice?.bar_alerts === false) return null;
  return { email, firstName: user.user_metadata?.full_name?.split(" ")[0] || "there" };
}
