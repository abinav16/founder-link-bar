import { createServerFn } from "@tanstack/react-start";
import { SUPPORTER_SPOTS } from "./supporter";

/** Supporter spots still open. Counts paid Supporters, including those waiting for approval. Null when it can't be read. */
export const getSupporterSpots = createServerFn({ method: "GET" }).handler(async (): Promise<number | null> => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { count, error } = await supabaseAdmin.from("startups").select("id", { count: "exact", head: true })
    .eq("membership_mode", "supporter").gt("supporter_until", new Date().toISOString());
  if (error || count === null) { console.error("[supporter] spots", error); return null; }
  return Math.max(0, SUPPORTER_SPOTS - count);
});
