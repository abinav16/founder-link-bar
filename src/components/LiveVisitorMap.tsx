import { useCallback, useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { supabase } from "@/integrations/supabase/client";
import { COUNTRY_CENTROIDS, COUNTRY_NAMES, flagEmoji, pinPosition } from "@/lib/geo-centroids";
import { funName, avatarUrl, avatarFallback } from "@/lib/fun-name";
import { MAP_THEMES, MapControls, MapKey, VisitorFeed, VisitorStats, matchesFilter, sourceLabel, type ActiveFilter, type FeedEvent, type FilterType } from "./LiveMapPanels";
import { LIVE_VISITOR_LIMIT, prependVisitor, uniqueVisitors, visitorKey } from "@/lib/live-visitor-history";
import { getMySiteVisits } from "@/lib/supporter-visits.functions";

// Global error hook for avatar <img> tags inside raw HTML strings (map pins/popups).
// Swaps a failed DiceBear request for a locally generated initial badge.
if (typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).__sbAvatarErr = (img: HTMLImageElement) => {
    img.onerror = null;
    img.src = avatarFallback(img.dataset.sbid ?? "");
  };
}

const MAPBOX_TOKEN = (import.meta.env.VITE_MAPBOX_TOKEN as string | undefined) ?? "pk.eyJ1IjoiZGFuaWVsYWJpbmF2MTYiLCJhIjoiY21tY2FlNG16MDNpcTJyc2ZoNjEzbzU2YyJ9.6DoJDeW5TxYvuEnOc2R47g";
const PIN_LIFETIME_MS = 5 * 60 * 1000; // pins stay on globe for 5 minutes (matches "active now" window)
// Marker row for the startupbar.co marketing site. Every real landing on
// startupbar.co inserts an impressions row with shown_startup_id = this id
// (see src/routes/api/public/track.site-visit.ts). The welcome-page globe
// filters to these rows so it counts actual site visits, not widget-bar
// impressions on partner startups.
const STARTUPBAR_SITE_ID = "0d2db708-f4e9-4b77-bd83-c446826c76b1";
const DEVICES = ["mobile", "desktop", "tablet"];
const OSES = ["Windows", "macOS", "iOS", "Android", "Linux"];
const BROWSERS = ["Chrome", "Safari", "Firefox", "Edge"];

/** How many of the newest visitors keep their face; everyone earlier is a light. */
const FACES = 6;
/** Below this width the numbers and list sit under the globe, not beside it. */
const WIDE_PX = 860;

const SPACE_FOG: mapboxgl.FogSpecification = {
  color: "rgb(176,184,204)",
  "high-color": "rgb(34,38,52)",
  "horizon-blend": 0.02,
  "space-color": "rgb(6,8,16)",
  "star-intensity": 0.35,
};

/** Page paths and referrers come from visitors, so never trust them as HTML. */
function esc(text: string) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Turns Mapbox's gray dark style into a deep blue night, labels only up close. */
function paintMidnight(map: mapboxgl.Map) {
  for (const layer of map.getStyle()?.layers ?? []) {
    if (layer.type === "background") map.setPaintProperty(layer.id, "background-color", "#2c3a5e");
    else if (layer.type === "symbol") map.setLayerZoomRange(layer.id, 3, 24);
    else if (layer.type === "fill" && layer.id.startsWith("water")) map.setPaintProperty(layer.id, "fill-color", "#0c1226");
    else if (layer.type === "fill") map.setLayerZoomRange(layer.id, 4, 24);
    else if (layer.type === "line" && layer.id.includes("admin-0")) map.setPaintProperty(layer.id, "line-color", "rgba(150,175,235,0.22)");
    else if (layer.type === "line") map.setLayerZoomRange(layer.id, 4, 24);
  }
}

interface LivePin {
  id: string;
  country: string;
  device: string;
  referrerName: string;
  lng: number;
  lat: number;
  marker: mapboxgl.Marker;
  popup: mapboxgl.Popup | null;
  createdAt: number;
}

interface LiveVisitorMapProps {
  scopeStartupId?: string;
  title?: string;
  networkMode?: boolean;
  devSimulate?: boolean;
  startupName?: string;
  startupLogoUrl?: string;
  /** Supporters have no bar, so their map draws visits from their tracking line instead. */
  siteVisits?: boolean;
}

export function LiveVisitorMap({ scopeStartupId, title = "Live network activity", networkMode = false, devSimulate = false, startupName, startupLogoUrl, siteVisits = false }: LiveVisitorMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const pinsRef = useRef<LivePin[]>([]);
  const seenRef = useRef(new Set<string>());
  const seenVisitorsRef = useRef(new Set<string>());
  const anyApprovedIdRef = useRef<string | null>(null);
  const nameCacheRef = useRef(new Map<string, { name: string; websiteUrl: string | null }>());

  const [recentCount, setRecentCount] = useState(0);
  const [simulating, setSimulating] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  // Browsers without WebGL (screenshot tools, some locked-down machines) cannot
  // draw the globe. The map must not take the page down with it.
  const [noGlobe, setNoGlobe] = useState(false);
  const [feed, setFeed] = useState<FeedEvent[]>([]);
  const [referrerCounts, setReferrerCounts] = useState<Map<string, number>>(new Map());
  const [countryCounts, setCountryCounts] = useState<Map<string, number>>(new Map());
  const [deviceCounts, setDeviceCounts] = useState<Map<string, number>>(new Map());
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [livePinIds, setLivePinIds] = useState<string[]>([]);
  const [activeFilter, setActiveFilter] = useState<ActiveFilter | null>(null);
  const activeFilterRef = useRef<ActiveFilter | null>(null);
  const [projection, setProjection] = useState<"globe" | "mercator">("globe");
  const [autoRotate, setAutoRotate] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const autoRotateRef = useRef(autoRotate);
  // While the camera turns to a new visitor the spin waits, then carries on.
  const holdSpinUntilRef = useRef(0);
  const shownVisitorRef = useRef<string | null>(null);
  const loadedScopeRef = useRef<string | null>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(true);
  const rafRef = useRef<number | null>(null);
  const projectionRef = useRef<"globe" | "mercator">("globe");
  // When the viewer is exploring the globe themselves (dragging, zooming, or
  // reading an open visitor card) we never move the camera or rebuild pins
  // under them. Live data keeps flowing; the view just stays where they put it.
  const lastInteractionRef = useRef(0);
  const popupOpenRef = useRef(false);
  const pendingRefreshRef = useRef(false);
  const IDLE_MS = 20000;
  const isViewerBusy = () =>
    popupOpenRef.current || Date.now() - lastInteractionRef.current < IDLE_MS;
  const [mapTheme, setMapTheme] = useState("dark-v11");
  // Tracks the last style URL actually applied to the map, so we skip the initial
  // effect run (map already loaded dark-v11 in the constructor).
  const appliedThemeRef = useRef("dark-v11");
  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;
    // Mapbox only follows the window, so tell it when just its box changes.
    const ro = new ResizeObserver(() => { setWide(shell.offsetWidth >= WIDE_PX); mapRef.current?.resize(); });
    ro.observe(shell);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  async function simulateVisitor() {
    setSimulating(true);
    try {
      let targetId = scopeStartupId ?? anyApprovedIdRef.current;
      if (!targetId) {
        const { data } = await supabase.from("startups").select("id").eq("status", "approved").limit(1).maybeSingle();
        targetId = data?.id ?? null;
        anyApprovedIdRef.current = targetId;
      }
      if (!targetId) return;

      const codes = Object.keys(COUNTRY_CENTROIDS);
      const country = codes[Math.floor(Math.random() * codes.length)];
      const device = DEVICES[Math.floor(Math.random() * DEVICES.length)];
      const os = OSES[Math.floor(Math.random() * OSES.length)];
      const browser = BROWSERS[Math.floor(Math.random() * BROWSERS.length)];
      const path = ["/", "/pricing", "/blog", "/features"][Math.floor(Math.random() * 4)];

      const isWidgetClickExample = Math.random() < 0.3;
      const { error } = await supabase.from("impressions").insert({
        shown_startup_id: targetId,
        host_startup_id: isWidgetClickExample ? null : targetId,
        country,
        device,
        os,
        browser,
        path,
        referrer: isWidgetClickExample ? "startupbar:notapadplus.com" : "dev-simulate",
      });

      if (error) {
        // Cached target may no longer be approved — re-resolve once and retry.
        anyApprovedIdRef.current = null;
        const { data } = await supabase.from("startups").select("id").eq("status", "approved").limit(1).maybeSingle();
        const retryId = data?.id;
        if (retryId) {
          anyApprovedIdRef.current = retryId;
          await supabase.from("impressions").insert({
            shown_startup_id: retryId,
            host_startup_id: retryId,
            country,
            device,
            os,
            browser,
            path,
            referrer: "dev-simulate",
          });
        }
      }
    } finally {
      setSimulating(false);
    }
  }

  // Friendly names for well-known external referrer domains
  const KNOWN_REFERRERS: Record<string, string> = {
    "google.com": "Google", "google.co.uk": "Google", "google.ca": "Google",
    "google.com.au": "Google", "google.de": "Google", "google.fr": "Google",
    "bing.com": "Bing", "yahoo.com": "Yahoo", "duckduckgo.com": "DuckDuckGo",
    "t.co": "Twitter / X", "twitter.com": "Twitter / X", "x.com": "Twitter / X",
    "linkedin.com": "LinkedIn", "lnkd.in": "LinkedIn",
    "facebook.com": "Facebook", "instagram.com": "Instagram",
    "reddit.com": "Reddit", "old.reddit.com": "Reddit",
    "github.com": "GitHub", "gist.github.com": "GitHub",
    "news.ycombinator.com": "Hacker News",
    "producthunt.com": "Product Hunt",
    "medium.com": "Medium", "substack.com": "Substack",
    "tiktok.com": "TikTok", "youtube.com": "YouTube",
    "discord.com": "Discord", "slack.com": "Slack",
    "notion.so": "Notion", "dev.to": "Dev.to",
  };

  function parseExternalReferrer(url: string): { name: string; websiteUrl: string } | null {
    if (!url || url === "dev-simulate") return null;
    try {
      const href = url.startsWith("http") ? url : `https://${url}`;
      const hostname = new URL(href).hostname.replace(/^www\./, "");
      // Hide internal Lovable preview/published project traffic and treat
      // lovable.dev as Direct (internal-ish referrer, not a real acquisition source)
      if (
        hostname.endsWith("lovableproject.com") ||
        hostname.endsWith("lovable.app") ||
        hostname === "lovable.dev" ||
        hostname.endsWith(".lovable.dev") ||
        // Payment/checkout hops are part of our own flow, not an acquisition source
        hostname.endsWith("dodopayments.com") ||
        hostname.endsWith("checkout.stripe.com") ||
        hostname.endsWith("paddle.com")
      ) return null;
      const name = KNOWN_REFERRERS[hostname] ?? hostname;
      return { name, websiteUrl: href };
    } catch {
      return null;
    }
  }

  async function resolveReferrer(
    hostStartupId: string | null,
    rawReferrer?: string | null
  ): Promise<{ name: string; websiteUrl: string | null }> {
    // Priority 1: referred by another startup in the network
    if (hostStartupId) {
      const cached = nameCacheRef.current.get(hostStartupId);
      if (cached) return cached;
      const { data } = await supabase.from("startups").select("name, website_url").eq("id", hostStartupId).maybeSingle();
      const result = { name: data?.name ?? "Unknown site", websiteUrl: data?.website_url ?? null };
      nameCacheRef.current.set(hostStartupId, result);
      return result;
    }
    // Priority 2: clicked through the StartupBar widget (startupbar or startupbar:abc.site)
    if (rawReferrer?.startsWith("startupbar")) {
      const via = rawReferrer.includes(":") ? rawReferrer.split(":").slice(1).join(":") : null;
      const name = via ? `StartupBar (${via})` : "StartupBar";
      return { name, websiteUrl: "https://startupbar.co" };
    }
    // Priority 3: external referrer URL (Google, Twitter, etc.)
    if (rawReferrer) {
      const parsed = parseExternalReferrer(rawReferrer);
      if (parsed) return parsed;
    }
    // Priority 4: genuinely direct / no referrer
    return { name: "Direct", websiteUrl: null };
  }

  function faviconFor(websiteUrl: string | null): string | null {
    if (!websiteUrl) return null;
    try {
      const domain = new URL(websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`).hostname;
      return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
    } catch {
      return null;
    }
  }

  async function addPin(
    id: string,
    country: string,
    device: string,
    hostStartupId: string | null,
    os: string,
    browser: string,
    path: string | null,
    rawReferrer?: string | null,
    createdAtMs?: number
  ) {

    const position = pinPosition(country, id);
    if (!position || !mapRef.current) return;

    const [lat, lng] = position;
    const { name: referrerName, websiteUrl } = await resolveReferrer(hostStartupId, rawReferrer);
    if (!mapRef.current) return;

    // Same visitor again (bar rotation, refresh, new page): move their single
    // pin forward instead of adding another person to the globe.
    const existing = pinsRef.current.find((p) => p.id === id);
    if (existing) {
      const ts = createdAtMs ?? Date.now();
      if (ts <= existing.createdAt) return;
      if (existing.popup?.isOpen()) {
        existing.createdAt = ts;
        syncLivePinIds();
        return;
      }
      existing.marker.remove();
      existing.popup?.remove();
      pinsRef.current = pinsRef.current.filter((p) => p !== existing);
    }
    const referrerFavicon = faviconFor(websiteUrl);
    const name = funName(id);
    const avatar = avatarUrl(id);
    const flag = flagEmoji(country);
    const countryName = COUNTRY_NAMES[country] ?? country;

    const el = document.createElement("div");
    el.className = "lvm-pin";
    // Children ignore the pointer so clicks always land on the marker itself;
    // Mapbox's globe layering can swallow clicks that bubble from inside it.
    const face = `<img src="${esc(avatar)}" data-sbid="${esc(id)}" onerror="window.__sbAvatarErr&&window.__sbAvatarErr(this)" alt="" />`;
    el.innerHTML = `<span class="lvm-pin-face">${face}<i>${flag}</i></span><span class="lvm-pin-dot"></span>`;

    const row = (label: string, value: string, icon = "") =>
      `<div><dt>${label}</dt><dd>${icon}<span>${esc(value)}</span></dd></div>`;
    const popupHtml = `
      <div class="lvm-card">
        <header>${face}<div><strong>${esc(name)}</strong><span>${flag} ${esc(countryName)}</span></div></header>
        <dl>
          ${row("Came from", sourceLabel(referrerName), referrerFavicon ? `<img src="${esc(referrerFavicon)}" width="14" height="14" alt="" />` : "")}
          ${row("Page", (path ?? "/").split("?")[0])}
          ${row("Device", device.charAt(0).toUpperCase() + device.slice(1))}
          ${row("Browser", `${browser} on ${os}`)}
        </dl>
      </div>
    `;

    const pinRecord: LivePin = { id, country, device, referrerName, lng, lat, marker: null as unknown as mapboxgl.Marker, popup: null, createdAt: createdAtMs ?? Date.now() };

    el.addEventListener("click", (e) => {
      // Without this, the click bubbles to the map container where Mapbox's
      // default closeOnClick popup behavior immediately closes the popup we
      // just opened, in the same tick — it would never visibly appear.
      e.stopPropagation();
      const map = mapRef.current!;

      // Pick an anchor based on which quadrant of the visible map the pin sits
      // in, so the popup always opens toward the center and never gets clipped
      // by this component's own overflow-hidden edges.
      const point = map.project([lng, lat]);
      const container = map.getContainer();
      const vAnchor = point.y < container.clientHeight / 2 ? "top" : "bottom";
      const hAnchor = point.x < container.clientWidth / 2 ? "left" : "right";
      const anchor = `${vAnchor}-${hAnchor}` as mapboxgl.PopupOptions["anchor"];

      pinRecord.popup?.remove();
      const popup = new mapboxgl.Popup({ offset: 24, closeButton: true, className: "lvm-popup", anchor, maxWidth: "260px" })
        .setHTML(popupHtml)
        .setLngLat([lng, lat])
        .addTo(map);
      popupOpenRef.current = true;
      lastInteractionRef.current = Date.now();
      popup.on("close", () => {
        popupOpenRef.current = false;
        lastInteractionRef.current = Date.now();
      });
      pinRecord.popup = popup;
    });

    const marker = new mapboxgl.Marker({ element: el }).setLngLat([lng, lat]).addTo(mapRef.current);
    if (!matchesFilter(pinRecord, activeFilterRef.current)) {
      marker.getElement().style.display = "none";
    }
    pinRecord.marker = marker;
    pinsRef.current.push(pinRecord);
    syncLivePinIds();
  }

  /** Ids of pins inside the "active now" window — drives the live counter. */
  function syncLivePinIds() {
    const now = Date.now();
    // Visitors here now pulse, the newest few keep their face, and everyone
    // earlier today becomes a small light, so faces never pile up.
    const newest = [...pinsRef.current].sort((a, b) => b.createdAt - a.createdAt);
    newest.forEach((p, i) => {
      p.marker.getElement().dataset.tone = now - p.createdAt < PIN_LIFETIME_MS ? "live" : i < FACES ? "recent" : "past";
    });
    const next = pinsRef.current.filter((p) => now - p.createdAt < PIN_LIFETIME_MS).map((p) => p.id);
    setLivePinIds((prev) =>
      prev.length === next.length && prev.every((id, i) => id === next[i]) ? prev : next,
    );
  }

  /** Sizes the globe to its box, leaving room for the panels on wide layouts. */
  function fitGlobe() {
    const map = mapRef.current;
    const box = map?.getContainer();
    if (!map || !box) return;
    const beside = box.offsetWidth >= WIDE_PX ? 560 : 0;
    const diameter = Math.min(box.offsetHeight * 0.74, (box.offsetWidth - beside) * (beside ? 1 : 0.9));
    map.jumpTo({ center: [map.getCenter().lng, 22], zoom: Math.log2((diameter * Math.PI) / 512), padding: { top: 0, bottom: 60, left: 0, right: 0 } });
  }

  useEffect(() => {
    if (!MAPBOX_TOKEN || !containerRef.current) return;

    mapboxgl.accessToken = MAPBOX_TOKEN;
    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: "mapbox://styles/mapbox/dark-v11",
        center: [10, 25],
        zoom: 1.2,
        projection: "globe",
        attributionControl: false,
        interactive: true,
      });
    } catch {
      setNoGlobe(true);
      return;
    }
    map.on("error", (e) => { if (/webgl/i.test(String(e?.error?.message ?? ""))) setNoGlobe(true); });
    mapRef.current = map;

    map.on("load", () => {
      paintMidnight(map);
      map.setFog(SPACE_FOG);
      fitGlobe();
      setMapReady(true);
    });
    // Keep the globe filling its space until the viewer picks their own zoom.
    map.on("resize", () => { if (lastInteractionRef.current === 0 && projectionRef.current === "globe") fitGlobe(); });

    // Stop auto-rotate when the user interacts with the map
    const stopOnInteraction = () => {
      lastInteractionRef.current = Date.now();
      if (!autoRotateRef.current) return;
      autoRotateRef.current = false;
      setAutoRotate(false);
      if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    };
    map.on("mousedown", stopOnInteraction);
    map.on("touchstart", stopOnInteraction);
    map.on("wheel", stopOnInteraction);
    map.on("dragstart", stopOnInteraction);
    map.on("drag", stopOnInteraction);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    projectionRef.current = projection;
    if (!mapRef.current || !mapReady) return;
    mapRef.current.setProjection(projection);
    if (projection === "globe") fitGlobe();
    else frameFlatMap();
  }, [projection, mapReady]);

  // Auto-rotate: horizontal spin by incrementing center longitude, globe only.
  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (!autoRotate) {
      if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
      return;
    }
    let last = performance.now();
    const step = (now: number) => {
      if (!mapRef.current || !autoRotateRef.current) return;
      if (projectionRef.current === "globe" && now > holdSpinUntilRef.current && !popupOpenRef.current) {
        const delta = now - last;
        // 3 deg/sec, one full turn every two minutes
        const center = mapRef.current.getCenter();
        const newLng = ((center.lng + (delta / 1000) * 3) + 180) % 360 - 180;
        mapRef.current.jumpTo({ center: [newLng, center.lat] });
      }
      last = now;
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    };
  }, [autoRotate]);

  // Theme change: skip if already applied (handles StrictMode double-fire and initial mount).
  useEffect(() => {
    if (!mapRef.current || !mapReady) return;
    const theme = MAP_THEMES.find((t) => t.id === mapTheme);
    if (!theme || appliedThemeRef.current === mapTheme) return;
    appliedThemeRef.current = mapTheme;
    const map = mapRef.current;
    map.setStyle(theme.style);
    map.once("style.load", () => {
      if (mapTheme === "dark-v11") paintMidnight(map);
      map.setFog(SPACE_FOG);
    });
  }, [mapTheme, mapReady]);

  useEffect(() => {
    activeFilterRef.current = activeFilter;
    for (const pin of pinsRef.current) {
      const visible = matchesFilter(pin, activeFilter);
      pin.marker.getElement().style.display = visible ? "" : "none";
    }
  }, [activeFilter]);

  /** Flat map: zoom so every visitor fits between the panels. */
  function frameFlatMap() {
    const map = mapRef.current;
    const pins = pinsRef.current.filter((p) => matchesFilter(p, activeFilterRef.current));
    if (!map || pins.length === 0) return;
    const bounds = new mapboxgl.LngLatBounds();
    for (const p of pins) bounds.extend([p.lng, p.lat]);
    const side = map.getContainer().offsetWidth >= WIDE_PX ? 290 : 40;
    map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
    map.fitBounds(bounds, { padding: { top: 50, bottom: 70, left: side, right: side }, maxZoom: 3, duration: 800 });
  }

  // Turn to the newest person here now, so "here now" is always someone you can
  // see. Never move the camera while the viewer is exploring or reading a card.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || isViewerBusy()) return;
    if (projectionRef.current !== "globe") { frameFlatMap(); return; }
    const newest = pinsRef.current
      .filter((p) => matchesFilter(p, activeFilterRef.current))
      .sort((a, b) => b.createdAt - a.createdAt)[0];
    if (!newest || shownVisitorRef.current === newest.id) return;
    shownVisitorRef.current = newest.id;
    holdSpinUntilRef.current = performance.now() + 7000;
    map.easeTo({ center: [newest.lng, Math.max(-35, Math.min(35, newest.lat * 0.6))], duration: 1800 });
  }, [livePinIds, mapReady, activeFilter]);

  function toggleFilter(type: FilterType, value: string) {
    setActiveFilter((prev) => (prev?.type === type && prev.value === value ? null : { type, value }));
  }




  // Seed the summary card with today's real totals from the database, so it
  // reflects actual daily activity instead of only what streamed in live
  // since this page happened to be open.
  const refreshData = useCallback(async () => {
    const scope = (scopeStartupId ?? (networkMode ? "startupbar" : "network")) + (siteVisits ? ":visits" : "");
    const clear = () => {
      for (const pin of pinsRef.current) {
        pin.popup?.remove();
        pin.marker.remove();
      }
      pinsRef.current = [];
      setLivePinIds([]);
      seenRef.current = new Set<string>();
      seenVisitorsRef.current = new Set<string>();
      setFeed([]);
      setReferrerCounts(new Map());
      setCountryCounts(new Map());
      setDeviceCounts(new Map());
      setRecentCount(0);
    };
    // Only a different startup starts from empty. The 30 second refresh swaps
    // the numbers in place, so nothing blinks.
    if (loadedScopeRef.current !== scope) {
      loadedScopeRef.current = scope;
      clear();
    }
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      let query = supabase
        .from("impressions")
        .select("id, country, device, host_startup_id, referrer, path, created_at, os, browser, session_id")
        .gte("created_at", startOfDay.toISOString())
        // NOTE: a plain .neq() also drops rows where referrer IS NULL (SQL
        // NULL comparison), which silently hid every direct visit from the
        // globe. Keep nulls, exclude only the simulated rows.
        .or("referrer.is.null,referrer.neq.dev-simulate")
        .order("created_at", { ascending: false })
        .limit(5000);
      // Dashboard scope: show all visits that happened ON this startup's site
      // (widget snippet fires a row per pageview with host_startup_id = this startup).
      if (scopeStartupId) query = query.eq("host_startup_id", scopeStartupId);
      // Network/welcome-page scope: only real landings on startupbar.co itself,
      // not widget impressions on partner startups.
      else if (networkMode) query = query.eq("shown_startup_id", STARTUPBAR_SITE_ID);

      const data = siteVisits && scopeStartupId
        ? await getMySiteVisits({ data: { startupId: scopeStartupId, since: startOfDay.toISOString() } }).catch(() => null)
        : (await query).data;
      // Failed, or the viewer moved to another startup while this was loading.
      if (!data || loadedScopeRef.current !== scope) return;
      if (data.length === 0) { clear(); return; }

      for (const row of data) seenRef.current.add(row.id);
      // Rows are newest-first, so each visitor keeps their latest page/time.
      const visitors = uniqueVisitors(data);
      for (const row of visitors) seenVisitorsRef.current.add(visitorKey(row));

      const hostIds = new Set<string>();
      const ctryCounts = new Map<string, number>();
      const devCounts = new Map<string, number>();

      // When scoped to a host startup (dashboard), host_startup_id == scopeStartupId
      // for every row and is not a meaningful "referrer" — treat it as null so
      // the resolver falls through to the actual referrer URL.
      const effectiveHost = (hostId: string | null): string | null =>
        scopeStartupId && hostId === scopeStartupId ? null : hostId;

      for (const row of visitors) {
        const country = row.country?.toUpperCase();
        if (country) {
          ctryCounts.set(country, (ctryCounts.get(country) ?? 0) + 1);
        }
        const device = row.device ?? "unknown";
        devCounts.set(device, (devCounts.get(device) ?? 0) + 1);
        const eh = effectiveHost(row.host_startup_id);
        if (eh) hostIds.add(eh);
      }

      const nameById = new Map<string, string>();
      if (hostIds.size > 0) {
        const { data: startups } = await supabase.from("startups").select("id, name, website_url").in("id", [...hostIds]);
        for (const s of startups ?? []) {
          nameById.set(s.id, s.name);
          nameCacheRef.current.set(s.id, { name: s.name, websiteUrl: s.website_url });
        }
      }

      function resolveReferrerSync(hostId: string | null, rawRef: string | null | undefined): string {
        if (hostId) return nameById.get(hostId) ?? "Unknown site";
        if (rawRef?.startsWith("startupbar")) {
          const via = rawRef.includes(":") ? rawRef.split(":").slice(1).join(":") : null;
          return via ? `StartupBar (${via})` : "StartupBar";
        }
        if (rawRef) {
          const parsed = parseExternalReferrer(rawRef);
          if (parsed) return parsed.name;
        }
        return "Direct";
      }

      const refCounts = new Map<string, number>();
      for (const row of visitors) {
        const name = resolveReferrerSync(effectiveHost(row.host_startup_id), row.referrer);
        refCounts.set(name, (refCounts.get(name) ?? 0) + 1);
      }

      // Seed and realtime updates retain the same recent-history window.
      const seedFeed: FeedEvent[] = visitors.slice(0, LIVE_VISITOR_LIMIT).map((row) => {
        const code = row.country?.toUpperCase() ?? "";
        const referrerName = resolveReferrerSync(effectiveHost(row.host_startup_id), row.referrer);
        const key = visitorKey(row);
        return {
          id: key,
          name: funName(key),
          flag: code && flagEmoji(code),
          country: code,
          path: row.path ?? "/",
          device: row.device ?? "unknown",
          referrerName,
          ts: new Date(row.created_at ?? Date.now()).getTime(),
        };
      });
      setFeed(seedFeed);

      setReferrerCounts(refCounts);
      setCountryCounts(ctryCounts);
      setDeviceCounts(devCounts);
      setRecentCount(visitors.length);

      // Drop pins on the map for the most recent visitors, so the globe
      // isn't empty when opening a dashboard for a startup that already
      // has historical activity today.
      if (mapRef.current) {
        // Pin everyone from today. Visitors inside the 5-minute "active now"
        // window pulse; earlier ones are dimmed dots, so the globe matches the
        // list of recent visitors instead of looking empty.
        const nowMs = Date.now();
        const today = new Set(visitors.map(visitorKey));
        pinsRef.current = pinsRef.current.filter((p) => {
          if (today.has(p.id)) return true;
          p.popup?.remove();
          p.marker.remove();
          return false;
        });
        for (const row of visitors.slice(0, LIVE_VISITOR_LIMIT).reverse()) {
          const code = row.country?.toUpperCase();
          if (!code) continue;
          const createdAtMs = new Date(row.created_at ?? nowMs).getTime();
          addPin(
            visitorKey(row),
            code,
            row.device ?? "unknown",
            effectiveHost(row.host_startup_id),
            row.os ?? "unknown",
            row.browser ?? "unknown",
            row.path ?? "/",
            row.referrer,
            createdAtMs,
          );
        }
      }
  }, [scopeStartupId, networkMode, siteVisits]);

  useEffect(() => {
    if (!mapReady) return;
    refreshData();
    // Poll every 30s so the globe stays populated even if the realtime channel
    // silently drops. If the viewer is exploring right now we hold the rebuild
    // back and run it as soon as they go idle, so nothing jumps under them.
    let lastRun = Date.now();
    const t = setInterval(() => {
      const due = Date.now() - lastRun >= 30000;
      if (!due && !pendingRefreshRef.current) return;
      if (isViewerBusy()) { pendingRefreshRef.current = true; return; }
      pendingRefreshRef.current = false;
      lastRun = Date.now();
      refreshData();
    }, 3000);
    return () => clearInterval(t);
  }, [refreshData, mapReady]);


  useEffect(() => {
    const channelName = `live-map:${scopeStartupId ?? (networkMode ? "startupbar" : "network")}:${crypto.randomUUID()}`;
    const filter = scopeStartupId
      ? `host_startup_id=eq.${scopeStartupId}`
      : networkMode
        ? `shown_startup_id=eq.${STARTUPBAR_SITE_ID}`
        : undefined;

    const config = filter
      ? { event: "INSERT" as const, schema: "public", table: "impressions", filter }
      : { event: "INSERT" as const, schema: "public", table: "impressions" };

    const channel = supabase
      .channel(channelName)
      .on("postgres_changes", config, (payload) => {
        const row = payload.new as {
          id: string;
          country: string | null;
          device: string | null;
          host_startup_id: string | null;
          referrer: string | null;
          os: string | null;
          browser: string | null;
          path: string | null;
          session_id: string | null;
        };
        if (seenRef.current.has(row.id)) return;
        seenRef.current.add(row.id);

        const code = row.country?.toUpperCase();
        if (!code) return;

        // One session = one visitor: bar rotations and refreshes in the same
        // tab move that visitor's pin forward instead of adding a new person.
        const key = visitorKey(row);
        const isNewVisitor = !seenVisitorsRef.current.has(key);
        seenVisitorsRef.current.add(key);

        const device = row.device ?? "unknown";
        // Same normalization as refreshData: on a host-scoped dashboard, our own
        // startup id is not a referrer — fall through to the URL referrer.
        const effHost = scopeStartupId && row.host_startup_id === scopeStartupId ? null : row.host_startup_id;
        if (isNewVisitor) setRecentCount((c) => c + 1);
        addPin(key, code, device, effHost, row.os ?? "unknown", row.browser ?? "unknown", row.path, row.referrer);

        resolveReferrer(effHost, row.referrer).then(({ name: referrerName }) => {
          setFeed((prev) => prependVisitor(prev,
            { id: key, name: funName(key), flag: flagEmoji(code), country: code, path: row.path ?? "/", device, referrerName, ts: Date.now() },
          ));
          if (!isNewVisitor) return;

          setReferrerCounts((prev) => {
            const m = new Map(prev);
            m.set(referrerName, (m.get(referrerName) ?? 0) + 1);
            return m;
          });
          setCountryCounts((prev) => {
            const m = new Map(prev);
            m.set(code, (m.get(code) ?? 0) + 1);
            return m;
          });
          setDeviceCounts((prev) => {
            const m = new Map(prev);
            m.set(device, (m.get(device) ?? 0) + 1);
            return m;
          });
        });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [scopeStartupId, networkMode]);

  useEffect(() => {
    const MAX_PINS = LIVE_VISITOR_LIMIT;
    const t = setInterval(() => {
      if (pinsRef.current.length > MAX_PINS) {
        const drop = pinsRef.current
          .slice()
          .sort((a, b) => a.createdAt - b.createdAt)
          .slice(0, pinsRef.current.length - MAX_PINS);
        const dropIds = new Set(drop.map((p) => p.id));
        for (const p of drop) { p.marker.remove(); p.popup?.remove(); }
        pinsRef.current = pinsRef.current.filter((p) => !dropIds.has(p.id));
      }
      syncLivePinIds();
    }, 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);

  const visible = feed.filter((f) => matchesFilter(f, activeFilter));
  const liveIds = new Set(feed.filter((f) => nowTick - f.ts < PIN_LIFETIME_MS).map((f) => f.id));
  const tally = (type: FilterType, all: Map<string, number>, pick: (f: FeedEvent) => string) => {
    // The filtered group keeps every option so you can switch; the other two
    // recount from only the visitors that match.
    if (!activeFilter || activeFilter.type === type) return all;
    const counts = new Map<string, number>();
    for (const f of visible) counts.set(pick(f), (counts.get(pick(f)) ?? 0) + 1);
    return counts;
  };

  if (!MAPBOX_TOKEN) return <div className="lvm"><p className="lvm-missing">The map needs a Mapbox token in VITE_MAPBOX_TOKEN.</p></div>;

  return (
    <div ref={shellRef} className="lvm" data-wide={wide} role="group" aria-label={title}>
      <div className="lvm-stage">
        <div ref={containerRef} className="lvm-map" />
        <div className="lvm-shade" aria-hidden="true" />
        <div className="lvm-loading" data-done={mapReady || noGlobe}><i /><span>Loading globe…</span></div>
        {noGlobe && <p className="lvm-noglobe">The globe can't be shown in this browser. Live visits still appear here.</p>}
        {startupName && <div className="lvm-brand">{startupLogoUrl && <img src={startupLogoUrl} width={22} height={22} alt="" />}{startupName}</div>}
        <MapKey />
        <MapControls
          projection={projection}
          spinning={autoRotate}
          theme={mapTheme}
          simulating={simulating}
          onProjection={setProjection}
          onSpin={() => {
            holdSpinUntilRef.current = 0;
            if (projection !== "globe") { setProjection("globe"); setAutoRotate(true); } else setAutoRotate((v) => !v);
          }}
          onTheme={setMapTheme}
          onSimulate={devSimulate ? simulateVisitor : undefined}
        />
      </div>
      <div className="lvm-panels">
      <VisitorStats
        total={recentCount}
        liveCount={visible.filter((f) => liveIds.has(f.id)).length}
        counts={{
          country: tally("country", countryCounts, (f) => f.country),
          referrer: tally("referrer", referrerCounts, (f) => f.referrerName),
          device: tally("device", deviceCounts, (f) => f.device),
        }}
        filter={activeFilter}
        onToggle={toggleFilter}
        onClear={() => setActiveFilter(null)}
      />
      <VisitorFeed feed={visible} liveIds={liveIds} now={nowTick} detail={networkMode ? "source" : "page"} />
      </div>
    </div>
  );
}
