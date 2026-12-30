import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Startups whose click pack is still running. Their listings are highlighted. */
export async function getBoostedIds(supabase: SupabaseClient<Database>): Promise<Set<string>> {
  const { data, error } = await supabase.rpc("boosted_startup_ids" as never);
  if (error) console.error("[boosted] read", error.message);
  const rows = (data as unknown as (string | { boosted_startup_ids: string })[] | null) ?? [];
  return new Set(rows.map((r) => (typeof r === "string" ? r : r.boosted_startup_ids)));
}
