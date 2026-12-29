import { createServerFn } from "@tanstack/react-start";

export interface CardSupporter { id: string; name: string; description: string; website_url: string; logo_url: string | null }

/** Live Supporters for the card in the blog. Empty when there are none. */
export const getCardSupporters = createServerFn({ method: "GET" }).handler(async (): Promise<CardSupporter[]> => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("startups").select("id, name, description, website_url, logo_url")
    .eq("status", "approved").eq("banned", false).eq("membership_mode", "supporter").gt("supporter_until", new Date().toISOString());
  if (error) { console.error("[supporter-card] load", error.message); return []; }
  return data.map((s) => ({ ...s, description: s.description ?? "" }));
});
