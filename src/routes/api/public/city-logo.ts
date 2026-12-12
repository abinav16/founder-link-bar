import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { startupLogoSources } from "@/lib/startup-logo-sources";

// Same-origin logo for Startup City. WebGL can only draw images that allow
// cross-origin use, and most logo hosts (and Google's favicon service) don't,
// so the 3D signs load logos through here. Only approved startups are served,
// looked up by id: this never fetches a URL supplied by the caller.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BYTES = 1_000_000;

function safeHttps(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return null;
    const host = u.hostname;
    if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return null;
    if (/^[\d.]+$/.test(host) || host.includes(":")) return null; // IP literals
    return u;
  } catch {
    return null;
  }
}

async function fetchImage(url: URL): Promise<Response | null> {
  try {
    const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(5000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) return null;
    const body = await res.arrayBuffer();
    if (body.byteLength === 0 || body.byteLength > MAX_BYTES) return null;
    return new Response(body, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=86400, s-maxage=604800",
        "Access-Control-Allow-Origin": "*",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return null;
  }
}

export const Route = createFileRoute("/api/public/city-logo")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const params = new URL(request.url).searchParams;
        const id = params.get("id") ?? "";
        const bidId = params.get("bid") ?? "";
        if (!UUID.test(id) && !UUID.test(bidId)) return new Response("Bad request", { status: 400 });

        const supabase = createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
          auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
        });
        let site = "";
        let logo: string | null = null;
        if (UUID.test(id)) {
          // A listed startup.
          const { data } = await supabase
            .from("startups")
            .select("website_url, logo_url")
            .eq("id", id)
            .eq("status", "approved")
            .maybeSingle();
          if (!data) return new Response("Not found", { status: 404 });
          site = data.website_url ?? "";
          logo = data.logo_url;
        } else {
          // A StartupBid entry, from the public board.
          const { data } = await supabase.rpc("public_bid_board" as never);
          const entry = ((data ?? []) as { id: string; target_url: string; logo_url: string | null }[]).find((e) => e.id === bidId);
          if (!entry) return new Response("Not found", { status: 404 });
          site = entry.target_url;
          logo = entry.logo_url;
        }

        for (const src of startupLogoSources(site, logo)) {
          const url = safeHttps(src);
          if (!url) continue;
          const res = await fetchImage(url);
          if (res) return res;
        }
        return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=3600" } });
      },
    },
  },
});
