const DAY = 86_400;
const cookieName = (startupId: string) => `sb_pack_${startupId.slice(0, 8)}`;

/** The same browser counts once a day per startup, so nobody can click a pack away. */
export function countedToday(request: Request, startupId: string): boolean {
  return (request.headers.get("cookie") ?? "").split(";").some((c) => c.trim() === `${cookieName(startupId)}=1`);
}

/**
 * Counts a click that already passed the bot checks toward the startup's click
 * pack. Returns the cookie to set when it counted, or null when there is no
 * open pack. Never throws: a visit must not break over a count.
 */
export async function countPackClick(request: Request, startupId: string): Promise<string | null> {
  if (countedToday(request, startupId)) return null;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("record_delivered_click" as never, { _startup_id: startupId } as never);
    if (error) console.error("[click-packs] count", error.message);
    return (data as unknown) === true ? `${cookieName(startupId)}=1; Max-Age=${DAY}; Path=/api/public/widget/click; HttpOnly; Secure; SameSite=Lax` : null;
  } catch (err) {
    console.error("[click-packs] count", err);
    return null;
  }
}
