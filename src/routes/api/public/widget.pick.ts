import { createFileRoute } from "@tanstack/react-router";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { parseUA, extractCountry, extractIp, lookupCountry } from "@/lib/ua";
import { getPickWeights } from "@/lib/pick-weights";
import { getHostFactors, pickForBar } from "@/lib/supporter-boost";
import { isSupporterNow } from "@/lib/supporter-status";
import { isApprovedHost } from "@/lib/host-check";
import { isBotRequest, isOverHostCap } from "@/lib/bot-filter";
import { isLocalTraffic } from "@/lib/local-traffic";
import { appFor, isAppOnly, storeLinks, worksFor } from "@/lib/app-links";

const STARTUPBAR_SITE_ID = "0d2db708-f4e9-4b77-bd83-c446826c76b1";


/** Adds the founder's public name and photo, and keeps their account id private. */
async function withFounder<T extends { user_id: string | null }>(supabase: SupabaseClient<Database>, startup: T) {
  const { user_id, ...rest } = startup;
  let founder: { full_name: string | null; avatar_url: string | null } | undefined;
  if (user_id) {
    // Only decorates the hover card, so a failure must never cost the bar.
    try { founder = (await supabase.rpc("public_founder_info", { _user_id: user_id })).data?.[0]; } catch { /* ignore */ }
  }
  return { ...rest, founder_name: founder?.full_name ?? null, founder_avatar_url: founder?.avatar_url ?? null };
}

export const Route = createFileRoute("/api/public/widget/pick")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const host = url.searchParams.get("host");
        const domain = url.searchParams.get("domain");
        const preview = url.searchParams.get("preview") === "true";
        const sbref = url.searchParams.get("sbref");
        const pref = url.searchParams.get("pref");
        const pathParam = url.searchParams.get("path");

        const supabase = createClient<Database>(
          process.env.SUPABASE_URL!,
          process.env.SUPABASE_PUBLISHABLE_KEY!,
          { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } }
        );

        // Host's own bar placement preference (top by default). Returned with
        // every pick so the loader can position the bar without an extra call.
        let placement: "top" | "bottom" = "top";
        if (host) {
          const { data: hostRow } = await supabase
            .from("startups")
            .select("widget_placement")
            .eq("id", host)
            .maybeSingle();
          if ((hostRow as { widget_placement?: string } | null)?.widget_placement === "bottom") placement = "bottom";
        }

        // Non-members (rejected/pending/banned) with the script still installed
        // get StartupBar's own listing instead of the generic banner — shown,
        // but never counted as an impression.
        if (!preview && !(await isApprovedHost(supabase, host))) {
          const { data: self } = await supabase
            .from("startups")
            .select("id, name, website_url, description, logo_url, founder_quote, user_id")
            .eq("id", STARTUPBAR_SITE_ID)
            .eq("status", "approved")
            .maybeSingle();
          return Response.json(self ? { ...(await withFounder(supabase, self)), placement } : null, {
            headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" },
          });
        }




        let query = supabase
          .from("startups")
          .select("id, name, website_url, description, logo_url, founder_quote, user_id, membership_mode, supporter_until, app_store_url, play_store_url")
          .eq("status", "approved");

        if (host) query = query.neq("id", host);

        const { data, error } = await query;
        if (error || !data || data.length === 0) {
          return Response.json(null, {
            headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" },
          });
        }

        // An app this phone can't install would be a dead end.
        const browserId = request.headers.get("user-agent");
        // An app without a website can't show the bar, so it's here only while it is a Supporter.
        const paying = (s: (typeof data)[number]) => s.membership_mode === "supporter" && (!s.supporter_until || new Date(s.supporter_until).getTime() > Date.now());
        const filtered = data.filter((s) => worksFor(s, browserId) && (!isAppOnly(s.website_url) || paying(s)) && (!domain || !s.website_url?.toLowerCase().includes(domain.toLowerCase())));

        if (filtered.length === 0) {
          return Response.json(null, {
            headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" },
          });
        }

        // Reciprocity-weighted delivery: startups that send more impressions
        // into the network get shown proportionally more often (capped at 4x),
        // while small/new startups keep a guaranteed 1x baseline.
        // Supporters get the top share, steered to sites where people click.
        const supporters = new Set(filtered.filter((s) => isSupporterNow(s)).map((s) => s.id));
        const [weights, factors] = await Promise.all([
          getPickWeights(supabase),
          supporters.size && host ? getHostFactors(supabase, [...data.map((s) => s.id), host]) : {},
        ]);
        const { membership_mode: _mode, supporter_until: _until, app_store_url, play_store_url, ...pick } = pickForBar(filtered, {
          weights,
          supporters,
          hostFactor: host ? (factors as Record<string, number>)[host] : undefined,
          ownSite: host === STARTUPBAR_SITE_ID,
        });
        const shown = withFounder(supabase, pick);

        // Bots, floods and founders testing on localhost still get the bar,
        // they just never get counted.
        const countable =
          !preview &&
          !isBotRequest(request) &&
          !isLocalTraffic(request, domain, pref) &&
          !(await isOverHostCap(supabase, host, "impressions"));

        if (countable) {
          // Enrich impression with visitor context so the per-startup
          // dashboard globe can show real referrer/country/device instead
          // of falling back to "Direct" / "Unknown".
          const ua = request.headers.get("user-agent") ?? "";
          const { device, os, browser } = parseUA(ua);

          let country = extractCountry(request);
          if (!country) country = await lookupCountry(extractIp(request));

          // Referrer priority: sbref (utm_source=startupbar outbound) wins so
          // it lands in the "StartupBar" bucket; otherwise raw document.referrer
          // from the host page (browser Referer for network/leaderboard clicks
          // and organic referrers alike).
          const referrer = sbref
            ? (sbref.length > 500 ? sbref.slice(0, 500) : sbref)
            : (pref ? (pref.length > 500 ? pref.slice(0, 500) : pref) : null);

          const path = pathParam && pathParam.startsWith("/")
            ? pathParam.slice(0, 200)
            : null;

          // Dedupe: one impression per visitor session per shown startup.
          // Repeat pageviews still render the bar, they just don't inflate
          // the impression count (which was crushing reported CTR).
          const sid = url.searchParams.get("sid");
          let alreadyCounted = false;
          if (sid) {
            const { data: existing } = await supabase
              .from("impressions")
              .select("id")
              .eq("session_id", sid.slice(0, 64))
              .eq("shown_startup_id", pick.id)
              .limit(1);
            alreadyCounted = !!existing && existing.length > 0;
          }

          if (!alreadyCounted) {
            await supabase.from("impressions").insert({
              shown_startup_id: pick.id,
              host_startup_id: host ?? null,
              referrer,
              country: country ? country.toUpperCase() : null,
              device,
              os,
              browser,
              path,
              session_id: sid ? sid.slice(0, 64) : null,
            });
          }
        }

        return Response.json({ ...(await shown), placement, get_app: appFor({ website_url: pick.website_url, app_store_url, play_store_url }, browserId) !== null, stores: storeLinks({ website_url: pick.website_url, app_store_url, play_store_url }).map((l) => l.store) }, {
          headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" },
        });
      },
    },
  },
});
