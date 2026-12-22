import { createHash } from "crypto";
import { extractIp, parseUA } from "./ua";
import { visitorPlace, type VisitorPlace } from "./visitor-place";

export type AdminAttempt = VisitorPlace & {
  id: string; email: string | null; device: string | null; os: string | null; browser: string | null;
  tries: number; first_at: string; last_at: string;
};

/** Notes who was turned away from /admin. It must never get in the way of the answer. */
export async function recordAdminAttempt(request: Request, email: string | null) {
  try {
    const ua = parseUA(request.headers.get("user-agent") ?? "");
    const place = visitorPlace(request);
    // Scrambled with a server secret, so the address can't be worked back out.
    const visitorKey = createHash("sha256").update(`${process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""}:${extractIp(request) ?? "unknown"}`).digest("hex");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("record_admin_attempt" as never, {
      _visitor_key: visitorKey, _email: email,
      _country: place.country, _region: place.region, _city: place.city,
      _device: ua.device, _os: ua.os, _browser: ua.browser,
    } as never);
    if (error) console.error("[admin] attempt not saved", error.message);
  } catch (e) {
    console.error("[admin] attempt not saved", e instanceof Error ? e.message : e);
  }
}

/** The latest people turned away. Callers must check for the admin first. */
export async function listAdminAttempts(): Promise<AdminAttempt[] | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("admin_access_attempts" as never)
    .select("id, email, country, region, city, device, os, browser, tries, first_at, last_at")
    .order("last_at", { ascending: false }).limit(100);
  if (error) { console.error("[admin] attempts", error.message); return null; }
  return data as unknown as AdminAttempt[];
}
