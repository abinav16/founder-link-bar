import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { isApprovedHost } from "@/lib/host-check";
import { isBotRequest, isOverHostCap, isUserClick } from "@/lib/bot-filter";
import { isLocalTraffic } from "@/lib/local-traffic";
import { countPackClick } from "@/lib/click-packs.server";
import { recordSupporterCard } from "@/lib/supporter-card.server";
import { appFor, storeLinks, trackedStoreUrl } from "@/lib/app-links";
import { randomReferralToken, sha256 } from "@/lib/signup-tracking";

const STARTUPBAR_SITE_ID = "0d2db708-f4e9-4b77-bd83-c446826c76b1";

export const Route = createFileRoute("/api/public/widget/click")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const id = url.searchParams.get("id");
        const host = url.searchParams.get("host");
        const source = url.searchParams.get("source");
        const via = url.searchParams.get("via");
        const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
        const supabase = createClient<Database>(process.env.SUPABASE_URL!, key, { auth: { storage: undefined, persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => { const h = new Headers(init?.headers); h.set('apikey',key); if (key.startsWith('sb_')) h.delete('Authorization'); return fetch(input,{...init,headers:h}); } } });

        // Clicks only count when the host site is an approved member (or the
        // click came from StartupBar's own pages, where there is no host id)
        // and a person really clicked. Everyone still gets redirected.
        const hostOk =
          (await isApprovedHost(supabase, host)) &&
          !isBotRequest(request) &&
          isUserClick(request) &&
          !isLocalTraffic(request, via) &&
          !(await isOverHostCap(supabase, host, "clicks"));
        const hostId = hostOk ? (host ?? null) : null;

        // Badge click: not tied to a specific promoted startup — record against
        // the StartupBar site itself so it shows up as widget-sourced traffic.
        if (source === "badge") {
          if (hostOk) {
            await supabase.from("clicks").insert({ shown_startup_id: STARTUPBAR_SITE_ID, host_startup_id: hostId });
          }
          const dest = new URL("https://startupbar.co/from-the-bar");

          dest.searchParams.set("utm_source", "startupbar");
          dest.searchParams.set("utm_medium", "badge");
          dest.searchParams.set("utm_campaign", "network");
          if (via) dest.searchParams.set("_sbvia", via.slice(0, 200));
          return new Response(null, { status: 302, headers: { Location: dest.toString(), "Cache-Control": "no-store" } });
        }

        if (!id) return new Response("Missing id", { status: 400 });
        const { data: s } = await supabase.from("startups").select("website_url, status, app_store_url, play_store_url").eq("id", id).maybeSingle();
        if (!s || s.status !== "approved") return new Response("Not found", { status: 404 });

        let dest: URL;
        try { dest = new URL(s.website_url); } catch { return new Response("Invalid destination", { status: 400 }); }
        if (dest.protocol !== "https:" && dest.protocol !== "http:") return new Response("Invalid destination", { status: 400 });

        const headers = new Headers({ "Cache-Control": "no-store" });
        if (source !== "preview" && hostOk) {
          await supabase.from("clicks").insert({ shown_startup_id: id, host_startup_id: hostId });
          if (source === "card") await recordSupporterCard(id, true);
          const counted = await countPackClick(request, id);
          if (counted) headers.set("Set-Cookie", counted);
        }


        const medium =
          source === "dashboard" ? "dashboard"
          : source === "profile" ? "profile"
          : source === "preview" ? "preview"
          : source === "featured" ? "featured"
          : source === "card" ? "card"
          : "bar";
        const campaign =
          source === "dashboard" ? "dashboard"
          : source === "profile" || source === "preview" ? "profile"
          : source === "featured" ? "sponsored"
          : "network";
        // Phones go to their own store. A store button on our pages names the store it wants.
        const wanted = url.searchParams.get("store");
        const app = storeLinks(s).find((l) => l.store === wanted) ?? appFor(s, request.headers.get("user-agent"));
        if (app) {
          headers.set("Location", trackedStoreUrl(app, medium));
          return new Response(null, { status: 302, headers });
        }

        dest.searchParams.set("utm_source", "startupbar");
        dest.searchParams.set("utm_medium", medium);
        dest.searchParams.set("utm_campaign", campaign);
        if (via) dest.searchParams.set("_sbvia", via.slice(0, 200));
        // Only genuine approved partner-host clicks can mint attribution.
        // Fail closed for proof, but fail open for navigation on tracking errors.
        if (host && source !== 'preview' && source !== 'card' && source !== 'dashboard' && source !== 'profile' && hostOk && host !== id) {
          try {
            const { data: approved } = await supabase.rpc('is_approved_host', { _id: host });
            const { data: targetApproved } = await supabase.rpc('is_approved_host', { _id: id });
            const { data: config } = await supabase.rpc('signup_tracking_public', { _startup_id: id });
            if (approved === true && targetApproved === true && config && typeof config === 'object' && !Array.isArray(config) && config.enabled === true) {
              const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
              const token = randomReferralToken();
              const { error } = await supabaseAdmin.from('signup_referrals').insert({ startup_id: id, host_startup_id: host, token_hash: await sha256(token) });
              if (!error) dest.searchParams.set('_sbref', token);
            }
          } catch { /* Attribution failure must never break the partner visit. */ }
        }
        headers.set("Location", dest.toString());
        return new Response(null, { status: 302, headers });
      },
    },
  },
});

