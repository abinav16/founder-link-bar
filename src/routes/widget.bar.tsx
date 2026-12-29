import { createFileRoute, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Info, X } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { resolveWidgetPalette, widgetMutedColor } from "@/lib/widget-palette";
import type { Store } from "@/lib/app-links";
import { BarPreviewCard } from "@/components/widget/BarPreviewCard";
import { StartupFavicon } from "@/components/StartupFavicon";

const search = z.object({
  host: z.string().uuid().optional(),
  theme: z.enum(["light", "dark"]).optional(),
  bg: z.string().optional(),
  fg: z.string().optional(),
  domain: z.string().optional(),
  path: z.string().optional(),
  sbref: z.string().optional(),
  pref: z.string().optional(),
  sid: z.string().optional(),
  mobile: z.coerce.number().optional(),
  /** Sent by loaders that can cut the frame down to the bar plus its preview card. */
  preview: z.coerce.number().optional(),
});

/** How long each startup stays up, and how soon to look again while someone is reading. */
const ROTATE_MS = 30_000;
const HELD_RETRY_MS = 4_000;

/** The preview opens only when the mouse rests on the bar, not when it passes over. */
const PREVIEW_LOAD_MS = 120;
const PREVIEW_OPEN_MS = 450;
const PREVIEW_CLOSE_MS = 200;

export const Route = createFileRoute("/widget/bar")({
  validateSearch: search,
  head: () => ({ meta: [
    { title: "Founder network bar — StartupBar" },
    { name: "description", content: "Discover a founder startup through the StartupBar network widget." },
    { property: "og:title", content: "Founder network bar — StartupBar" },
    { property: "og:description", content: "Discover a founder startup through the StartupBar network widget." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: WidgetBar,
});

interface Startup {
  id: string;
  name: string;
  website_url: string;
  description: string;
  logo_url?: string | null;
  founder_quote?: string | null;
  founder_name?: string | null;
  founder_avatar_url?: string | null;
  /** The button opens an app store for this visitor. */
  get_app?: boolean;
  /** App stores the startup is in, for the hover card. */
  stores?: Store[];
}

const widgetTokens = {
  bg: "var(--widget-bg)", border: "var(--widget-border)",
  text: "var(--widget-fg)", textMuted: "var(--widget-muted)",
  ctaBg: "var(--widget-fg)", ctaText: "var(--widget-bg)",
  iconColor: "var(--widget-muted)", infoBg: "var(--widget-info-bg)",
  infoBorder: "var(--widget-border)", infoText: "var(--widget-muted)",
  infoHeading: "var(--widget-fg)", infoLink: "var(--widget-fg)",
};

function WidgetBar() {
  const { host, theme: urlTheme, bg, fg, domain, path, sbref, pref, sid, mobile, preview: previewParam } = useSearch({ from: "/widget/bar" });
  const [activeTheme, setActiveTheme] = useState<"light" | "dark">(urlTheme ?? "light");
  const [palette, setPalette] = useState(() => resolveWidgetPalette(bg, fg));
  const tokens = widgetTokens;
  // Paint the last startup shown in this session immediately so a page
  // navigation never flashes an empty/generic bar. The real pick request
  // still runs and swaps in fresh content (and owns impression counting).
  const cacheKey = `startupbar:last:${host ?? "none"}`;
  const [startup, setStartup] = useState<Startup | null>(null);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(cacheKey);
      if (raw) setStartup(JSON.parse(raw) as Startup);
    } catch {
      /* Storage may be unavailable on embedded sites. */
    }
  }, [cacheKey]);
  const [loaded, setLoaded] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [exitAttention, setExitAttention] = useState(false);
  const [placement, setPlacement] = useState<"top" | "bottom">("top");
  const exitUsed = useRef(false);
  const isMobile = mobile === 1;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const startupRef = useRef<Startup | null>(null);
  const showInfoRef = useRef(false);
  const dismissedRef = useRef(false);
  const pointerInsideRef = useRef(false);
  const canPreview = previewParam === 1 && mobile !== 1;
  const [preview, setPreview] = useState<"off" | "loading" | "open">("off");
  const previewTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const cardRef = useRef<HTMLAnchorElement>(null);
  const previewLater = (steps: Array<[number, "off" | "loading" | "open"]>) => {
    previewTimers.current.forEach(clearTimeout);
    previewTimers.current = steps.map(([ms, next]) => setTimeout(() => setPreview(next), ms));
  };
  const closePreview = () => { previewLater([]); setPreview("off"); };
  const restOnBar = (e: React.PointerEvent) => {
    if (!canPreview || e.pointerType !== "mouse" || !startup || showInfo) return;
    // The info, dismiss and StartupBar controls do their own thing.
    if ((e.target as Element).closest("[data-bar-control]")) { if (preview !== "open") closePreview(); return; }
    if (preview === "open") previewLater([]);
    else previewLater([[PREVIEW_LOAD_MS, "loading"], [PREVIEW_OPEN_MS, "open"]]);
  };
  useEffect(() => {
    window.addEventListener("resize", onResize);
    let width = window.innerWidth;
    // Opening the card changes the frame's height; only a new width moves it.
    function onResize() {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      closePreview();
    }
    return () => { window.removeEventListener("resize", onResize); previewTimers.current.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  startupRef.current = startup;
  showInfoRef.current = showInfo;
  dismissedRef.current = dismissed;


  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.source !== window.parent) return;
      // Bind messages to the actual embedding origin when the referrer is available.
      try {
        if (document.referrer && e.origin !== new URL(document.referrer).origin) return;
      } catch { return; }
      if (e.data && e.data.type === "startupbar:theme") {
        const t = e.data.theme;
        if (t === "light" || t === "dark") {
          setActiveTheme(t);
          setPalette(resolveWidgetPalette(e.data.background, e.data.foreground));
        }
      }
      if (e.data?.type === "startupbar:exit-close") closePreview();
      // Exit intent: never expand — just a glance-worthy shake + shimmer on
      // the compact bar, once per session.
      if (e.data?.type === "startupbar:exit" && !exitUsed.current && startupRef.current && !showInfoRef.current && !dismissedRef.current) {
        exitUsed.current = true;
        setExitAttention(true);
        window.setTimeout(() => setExitAttention(false), 1800);
        window.parent.postMessage({ type: "startupbar:exit-opened" }, e.origin);
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const [fadeIn, setFadeIn] = useState(true);
  const ctaLabel = startup?.get_app ? "Get the app" : "Try free";
  const clickUrl = (s: Startup) =>
    `/api/public/widget/click?id=${s.id}${host ? `&host=${host}` : ""}${domain ? `&via=${encodeURIComponent(domain)}` : ""}`;

  useEffect(() => {
    window.parent.postMessage({ type: "startupbar:exit-ready", ready: !!startup && !showInfo && !dismissed }, "*");
  }, [startup, showInfo, dismissed]);

  useEffect(() => {
    let cancelled = false;

    async function fetchStartup(): Promise<Startup | null> {
      try {
        const params = new URLSearchParams();
        if (host) params.set("host", host);
        if (domain) params.set("domain", domain);
        if (path) params.set("path", path);
        if (sbref) params.set("sbref", sbref);
        if (pref) params.set("pref", pref);
        if (sid) params.set("sid", sid);
        const res = await fetch(`/api/public/widget/pick?${params.toString()}`);
        if (res.ok) {
          const data = (await res.json()) as (Startup & { placement?: "top" | "bottom" }) | null;
          if (data?.placement) {
            setPlacement(data.placement);
            try {
              window.parent.postMessage({ type: "startupbar:placement", placement: data.placement }, "*");
            } catch { /* ignore */ }
          }
          if (data?.id) {
            try {
              const { id, name, website_url, description, logo_url, founder_quote, founder_name, founder_avatar_url, get_app, stores } = data;
              sessionStorage.setItem(cacheKey, JSON.stringify({ id, name, website_url, description, logo_url, founder_quote, founder_name, founder_avatar_url, get_app, stores }));
            } catch { /* ignore */ }
            return data;
          }
        }
      } catch {
        /* ignore */
      }
      return null;
    }

    (async () => {
      const first = await fetchStartup();
      if (cancelled) return;
      if (first) setStartup(first);
      setLoaded(true);
    })();

    // Never swap the startup under someone's cursor, keyboard focus or open
    // info panel: they would click one startup and land on another.
    const isHeld = () =>
      pointerInsideRef.current ||
      showInfoRef.current ||
      !!wrapperRef.current?.querySelector(":focus-visible");

    let timer: ReturnType<typeof setTimeout> | undefined;
    // Already picked (and counted as a view) but not on screen yet, so it is
    // kept and shown later instead of picking again.
    let pending: Startup | null = null;
    const schedule = (ms: number) => { timer = setTimeout(rotate, ms); };

    async function rotate() {
      if (cancelled || dismissedRef.current) return;
      if (isHeld() || document.visibilityState !== "visible") return schedule(HELD_RETRY_MS);
      pending ??= await fetchStartup();
      if (cancelled) return;
      if (!pending || pending.id === startupRef.current?.id) {
        pending = null;
        return schedule(ROTATE_MS);
      }
      if (isHeld()) return schedule(HELD_RETRY_MS);
      setFadeIn(false);
      timer = setTimeout(() => {
        if (cancelled) return;
        setFadeIn(true);
        // The cursor arrived mid-fade: bring the same startup back.
        if (isHeld()) return schedule(HELD_RETRY_MS);
        setStartup(pending);
        pending = null;
        schedule(ROTATE_MS);
      }, 400);
    }
    schedule(ROTATE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [host]);


  const lastSentHeight = useRef<number>(-1);
  useEffect(() => {
    const send = (h: number, card?: { left: number; width: number }) => {
      const rounded = Math.round(h);
      if (rounded === lastSentHeight.current && !card) return;
      lastSentHeight.current = rounded;
      window.parent.postMessage({ type: "startupbar:resize", height: rounded, overlay: !!card, card }, "*");
    };

    if (dismissed) {
      send(0);
      return;
    }

    if (!showInfo) {
      const card = preview === "open" ? cardRef.current?.getBoundingClientRect() : undefined;
      if (card) send(36 + card.height, { left: card.left, width: card.width });
      else send(36);
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      send(wrapperRef.current?.scrollHeight || 36);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [dismissed, loaded, showInfo, placement, preview]);



  if (dismissed) return null;

  const barStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 8,
    height: 36,
    width: "100%",
    padding: "0 6px",
    background: tokens.bg,
    borderBottom: `1px solid ${tokens.border}`,
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    fontSize: 13,
    color: tokens.text,
    boxSizing: "border-box",
  };

  const iconBtnStyle: React.CSSProperties = {
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 22,
    height: 22,
    borderRadius: 4,
    border: "none",
    background: "none",
    color: tokens.iconColor,
    cursor: "pointer",
    padding: 0,
  };

  const labelStyle: React.CSSProperties = {
    background: tokens.ctaBg,
    color: tokens.ctaText,
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: 0,
    padding: "3px 8px",
    borderRadius: "999px",
    textDecoration: "none",
    flexShrink: 0,
  };

  const arrowLinkBase: React.CSSProperties = {
    flexShrink: 0,
    background: tokens.ctaBg,
    color: tokens.ctaText,
    textDecoration: "none",
    padding: "4px 12px",
    borderRadius: "999px",
    fontSize: 12,
    fontWeight: 600,
    lineHeight: 1.4,
    transition: "background 150ms ease",
  };

  // The pill, the info box and the empty bar all lead people to the same page.
  const joinUrl = `/api/public/widget/click?source=badge${host ? `&host=${host}` : ""}${domain ? `&via=${encodeURIComponent(domain)}` : ""}`;

  return (
    <div ref={wrapperRef}
      onPointerEnter={(e) => { if (e.pointerType !== "touch") pointerInsideRef.current = true; }}
      onPointerLeave={() => { pointerInsideRef.current = false; previewLater([[PREVIEW_CLOSE_MS, "off"]]); }}
      style={palette ? {
      "--widget-bg": palette.background,
      "--widget-fg": palette.foreground,
      "--widget-muted": widgetMutedColor(palette),
    } as React.CSSProperties : undefined} className={`sb-widget-shell ${activeTheme === "dark" ? "sb-widget-dark" : ""} ${placement === "bottom" ? "sb-widget-bottom" : ""} ${preview !== "off" ? "has-preview" : ""}`}>
      <div
        className={`sb-widget-compact ${exitAttention ? "sb-exit-attention" : ""}`}
        style={{ ...barStyle, cursor: startup ? "pointer" : undefined }}
        onPointerOver={restOnBar}
        onClick={() => {
          if (!startup) return;
          closePreview();
          window.open(clickUrl(startup), "_blank", "noopener,noreferrer");
        }}
      >
        {/* Info button — always visible */}
        <Button variant="ghost" size="icon" className="sb-widget-icon" data-bar-control onClick={(e) => { e.stopPropagation(); closePreview(); setShowInfo(v => !v); }} aria-label="About StartupBar" aria-expanded={showInfo} title="About StartupBar" style={iconBtnStyle}>
          <Info size={12} />
        </Button>

        {/* STARTUPBAR badge — hidden on mobile to save space */}
        {!isMobile && (
          <a data-bar-control onClick={(e) => e.stopPropagation()} href={joinUrl} target="_blank" rel="noopener noreferrer nofollow sponsored" style={labelStyle}>
            STARTUPBAR
          </a>
        )}


        {startup ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              flex: 1,
              minWidth: 0,
              justifyContent: isMobile ? "flex-start" : "center",
              opacity: fadeIn ? 1 : 0,
              transition: "opacity 400ms ease-in-out",
            }}
          >
            <StartupFavicon
              url={startup.website_url}
              name={startup.name}
              logoUrl={startup.logo_url}
              size={14}
              className="rounded-sm shrink-0"
            />
            <span style={{ fontWeight: 600, color: tokens.text, flexShrink: 1, minWidth: 0, maxWidth: isMobile ? "32%" : "35%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{startup.name}</span>

            {/* Description: marquee on mobile, truncated on desktop */}
            {isMobile ? (
              <span style={{ flex: 1, overflow: "hidden", position: "relative", minWidth: 0 }}>
                <span className="sb-marquee-track" style={{ color: tokens.textMuted }}>
                  <span className="sb-marquee-item">· {startup.description}</span>
                  <span className="sb-marquee-item" aria-hidden="true">· {startup.description}</span>
                </span>
              </span>

            ) : (
              <span style={{ color: tokens.textMuted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: "0 1 auto", minWidth: 0 }}>
                &nbsp;· {startup.description}
              </span>
            )}
          </div>
        ) : !loaded ? (
          /* First pick still in flight: neutral skeleton, never the generic
             fallback copy (which used to flash on every navigation). */
          <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 0 }} aria-hidden="true">
            <span style={{ width: 14, height: 14, borderRadius: 3, background: tokens.border, flexShrink: 0 }} />
            <span style={{ width: 80, height: 8, borderRadius: 4, background: tokens.border, flexShrink: 0 }} />
            <span style={{ flex: 1, height: 8, borderRadius: 4, background: tokens.border, minWidth: 0, maxWidth: 260 }} />
          </div>
        ) : (
          <>
            <span style={{ color: tokens.textMuted, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              Discover founder-built tools — join the free traffic exchange
            </span>
            <a
              href={joinUrl}
              target="_blank"
              rel="noopener noreferrer nofollow sponsored"
              style={{ flexShrink: 0, fontWeight: 500, color: tokens.text, textDecoration: "none", fontSize: 12 }}
            >
              Join free →
            </a>
          </>
        )}

        {/* CTA pill — sits after the centered content group so it stays on the right */}
        {startup && (
          <a
            onClick={(e) => { e.stopPropagation(); closePreview(); }}
            className="sb-visit-cta"
            href={clickUrl(startup)}
            target="_blank"
            rel="noopener noreferrer nofollow sponsored"
            style={arrowLinkBase}
          >
            {ctaLabel}<span className="sb-visit-arrow">→</span>
          </a>
        )}

        {/* X button — desktop only */}
        {!isMobile && (
          <Button variant="ghost" size="icon" className="sb-widget-icon" data-bar-control onClick={(e) => {
            e.stopPropagation();
            window.parent.postMessage({ type: "startupbar:resize", height: 0 }, "*");
            setDismissed(true);
          }} aria-label="Dismiss" title="Dismiss StartupBar" style={iconBtnStyle}>
            <X size={11} />
          </Button>
        )}
      </div>
      {startup && preview !== "off" && !showInfo && (
        <BarPreviewCard key={startup.id} startup={startup} href={clickUrl(startup)} open={preview === "open"} cardRef={cardRef} onVisit={closePreview} />
      )}
      {showInfo && <InfoPanel tokens={tokens} joinUrl={joinUrl} />}
    </div>
  );
}

function InfoPanel({ tokens, joinUrl }: { tokens: typeof widgetTokens; joinUrl: string }) {
  return (
    <div className="sb-widget-info" style={{
      borderTop: `1px solid ${tokens.infoBorder}`,
      background: tokens.infoBg,
      padding: "10px 16px 12px",
      fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    }}>
      <p style={{ margin: "0 0 3px", fontSize: 11, fontWeight: 600, color: tokens.infoHeading }}>Founder-to-founder growth</p>
      <p style={{ margin: "0 0 8px", fontSize: 10, color: tokens.infoText, lineHeight: 1.55 }}>
        This bar shows startups from the <strong style={{ color: tokens.infoHeading }}>StartupBar</strong> network — founders who display each other's startups for free mutual traffic. No ads, no cost.
      </p>
      <a href={joinUrl} target="_blank" rel="noopener noreferrer nofollow sponsored"
        style={{ fontSize: 10, fontWeight: 600, color: tokens.infoLink, textDecoration: "none" }}>
        Have a startup? Join free →
      </a>
    </div>
  );
}
