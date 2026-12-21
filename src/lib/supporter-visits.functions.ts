import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Visits to a Supporter's own site, recorded by their tracking line. Those rows
 * live in site_visits, which only the server can read, so the owner gets them
 * here after we check the listing is theirs. Shaped like the bar's impression
 * rows so the visitor map can draw them the same way.
 */
export const getMySiteVisits = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({ startupId: z.string().uuid(), since: z.string().datetime() }).parse(value))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: owned } = await supabaseAdmin
      .from("startups").select("id").eq("id", data.startupId).eq("user_id", context.userId).maybeSingle();
    if (!owned) return [];
    const { data: rows, error } = await supabaseAdmin
      .from("site_visits")
      .select("id, country, device, referrer, path, created_at, os, browser, session_id")
      .eq("startup_id", data.startupId)
      .gte("created_at", data.since)
      .order("created_at", { ascending: false })
      .limit(5000);
    if (error) throw new Error("Could not load your visitors.");
    return (rows ?? []).map((r) => ({ ...r, host_startup_id: null as string | null }));
  });
