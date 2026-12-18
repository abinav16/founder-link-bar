import { SiteHeader } from "@/components/SiteHeader";
import { ADDITIONAL_LISTING_PRICE_USD, offerUsd, supporterAfterTrial, usd } from "@/lib/checkout-plans";
import { Button } from "@/components/ui/button";
import { StartupCategorySelect } from "@/components/StartupCategorySelect";
import { STARTUP_CATEGORIES, isStartupCategory } from "@/lib/startup-categories";
import { SUPPORTER_PRICE_USD, SUPPORTER_TRIAL_DAYS } from "@/lib/supporter";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { StartupFavicon } from "@/components/StartupFavicon";
import { trackFunnel } from "@/lib/funnel";
import { SitePreviewSurface } from "@/components/SitePreviewSurface";
import { resolveEmbedUrl } from "@/lib/preview-probe.functions";
import { resolveWidgetPalette, widgetMutedColor } from "@/lib/widget-palette";
import { emptySignupDraft, type SignupTrackingDraft } from "@/components/SignupTrackingSetup";
import { ApplySignupTracking } from "@/components/ApplySignupTracking";
import { saveSignupTracking } from "@/lib/signup-tracking.functions";
import { normalizeSuccessPath } from "@/lib/signup-tracking";
import { useServerFn } from "@tanstack/react-start";
import { EmailSnippetHandoff } from "@/components/EmailSnippetHandoff";
import { ApplySignIn } from "@/components/apply/ApplySignIn";
import { getNewsletterBookedDates } from "@/lib/newsletter-availability.functions";
import { isNewsletterDateAvailable } from "@/lib/newsletter-slots";
import { INSTALL_ID_RE as UUID_RE, resolvePinnedInstallId, siteInstallKey } from "@/lib/application-install-id";
import { parseISO } from "date-fns";

import {
  ArrowRight, ExternalLink,
  Copy, Check, CheckCircle2, XCircle, Loader2, ShieldAlert, ChevronDown,
  Sparkles, EyeOff, Globe2, ChartNoAxesCombined, RefreshCw, ChevronLeft, ChevronRight,
} from "lucide-react";


export const Route = createFileRoute("/apply")({
  head: () => ({
    meta: [
      { name: "twitter:card", content: "summary" },
      { property: "og:type", content: "website" },
      { title: "Apply — StartupBar" },
      { name: "description", content: "Submit your startup to join the StartupBar network. Get featured on other founders' sites and grow together through free traffic exchange." },
      { property: "og:title", content: "Apply — StartupBar" },
      { property: "og:description", content: "Submit your startup to join the StartupBar network and get featured on other founders' sites." },
      { property: "og:url", content: "https://startupbar.co/apply" },
    ],
    links: [{ rel: "canonical", href: "https://startupbar.co/apply" }],
  }),
  ssr: false,
  component: Apply,
});

const schema = z.object({
  name: z.string().trim().min(2).max(60),
  website_url: z.string().trim().url().max(200),
  description: z.string().trim().min(10).max(100),
  category: z.enum(STARTUP_CATEGORIES, { message: "Choose a startup category." }),
  founder_quote: z.string().trim().max(280).optional(),
});

function BarPreview({ name, url, desc, placement = "top", noBar = false, mobile = false }: { name: string; url: string; desc: string; placement?: "top" | "bottom"; noBar?: boolean; mobile?: boolean }) {
  const displayName = name || "Your Startup";
  const displayDesc = desc || "Your one-liner goes here";

  // Live site preview: as soon as what's typed looks like a real domain, load
  // the actual site inside the mock window (same behaviour as the home hero).
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  useEffect(() => {
    const raw = (url || "").trim().replace(/^@/, "").replace(/\s+/g, "");
    if (!raw) { setPreviewUrl(null); return; }
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    let host = "";
    let href = "";
    try {
      const u = new URL(withProto);
      host = u.hostname;
      href = u.toString();
    } catch { setPreviewUrl(null); return; }
    if (!/^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}$/i.test(host)) { setPreviewUrl(null); return; }
    const t = window.setTimeout(() => setPreviewUrl(href), 250);
    return () => window.clearTimeout(t);
  }, [url]);

  // Share the homepage/site surface probe, including its stylesheet colors.
  const previewProbe = useQuery({
    queryKey: ["embed-probe-colors-v2", previewUrl],
    queryFn: () => {
      if (!previewUrl) throw new Error("A preview URL is required");
      return resolveEmbedUrl({ data: { url: previewUrl } });
    },
    enabled: !!previewUrl,
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const palette = resolveWidgetPalette(previewProbe.data?.bg, previewProbe.data?.fg);
  const paletteStyle = palette ? {
    "--mock-bg": palette.background,
    "--mock-fg": palette.foreground,
    "--mock-muted": widgetMutedColor(palette),
  } as CSSProperties : undefined;

  const previewHost = (() => {
    if (!previewUrl) return "somefounder.com";
    try { return new URL(previewUrl).hostname.replace(/^www\./, ""); } catch { return "somefounder.com"; }
  })();

  const bar = <WidgetBarMock mobile={mobile} name={displayName} desc={displayDesc} url={url} placement={placement} />;
  return (
    <div style={paletteStyle} className={`site-mock mock-blend ${mobile ? "is-phone" : ""}`}>
      {mobile ? <PhoneStatus /> : <div className="site-chrome"><i /><i /><i /><span>{previewHost}</span></div>}
      {!noBar && placement === "top" && bar}
      <div className="site-page">
        {previewUrl ? (
          <SitePreviewSurface url={previewUrl} heightCls="h-full" viewportWidth={mobile ? 390 : 1280} />
        ) : (
          <div className="site-ghost" aria-hidden><nav><i /><span /><span /><b /></nav><h3 /><h3 /><p /><p /><em /><section><i /><i /><i /></section></div>
        )}
        {noBar && (
          <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-hidden="true">
            <div className="sb-no-bar-label absolute inset-0 flex items-center justify-center">
              <span className="rounded-full border border-black/10 bg-white/95 px-6 py-3 text-lg font-bold text-black shadow-lg backdrop-blur-sm">No Bar</span>
            </div>
            <div className="sb-confetti-burst absolute inset-0">
              {Array.from({ length: 18 }, (_, index) => <span key={index} className="sb-confetti-piece" />)}
            </div>
          </div>
        )}
      </div>
      {!noBar && placement === "bottom" && bar}
      {mobile && <div className="site-safari" aria-hidden><span>{previewHost}</span><i /></div>}
    </div>
  );
}

const supporterSlides = [
  {
    icon: EyeOff,
    eyebrow: "Your site stays yours",
    title: "You don’t have to display a widget or bar.",
    body: "Nothing appears to your visitors. No layout changes, no extra space and no visual distraction.",
  },
  {
    icon: Globe2,
    eyebrow: "Visibility included",
    title: "Your startup still appears across the network.",
    body: "Get a fair, average member’s share of exposure without placing StartupBar on your own website.",
  },
  {
    icon: ChartNoAxesCombined,
    eyebrow: "Analytics are optional",
    title: "Unlock your visitor insights when you’re ready.",
    body: "Add one invisible line of code for your visitor map and on-site stats—or skip it and keep your listing active.",
  },
  {
    icon: Sparkles,
    eyebrow: "You stand out",
    title: "Your listing gets the gold highlight.",
    body: "Supporters glow gold on the network page and the leaderboard, the same highlight featured startups get.",
  },
  {
    icon: RefreshCw,
    eyebrow: "Always flexible",
    title: "Change your mind at any time.",
    body: "Switch to the free bar whenever you like. Cancelling stops renewal while your paid year continues.",
  },
] as const;

function SupporterStory() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % supporterSlides.length);
    }, 4800);
    return () => window.clearInterval(timer);
  }, [paused]);

  const show = (index: number) => setActive((index + supporterSlides.length) % supporterSlides.length);
  const slide = supporterSlides[active];
  const Icon = slide.icon;

  return (
    <section
      className="mt-4 overflow-hidden rounded-xl border border-black/10 bg-white shadow-[0_18px_50px_-30px_rgba(0,0,0,0.28)]"
      aria-label="Supporter membership benefits"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-black/8 bg-black/[0.018] px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase text-black/35 sm:text-[11px]">Supporter membership</p>
          <h3 className="mt-0.5 truncate text-base font-semibold text-black sm:text-lg">Supporter — ${SUPPORTER_PRICE_USD} / year</h3>
        </div>
        <span className="shrink-0 rounded-full border border-emerald-700/15 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase text-emerald-800">No bar</span>
      </div>

      <div
        className="relative min-h-[230px] px-4 pb-5 pt-5 sm:min-h-[224px] sm:px-6 sm:pt-6"
        onTouchStart={(e) => { touchX.current = e.touches[0]?.clientX ?? null; }}
        onTouchEnd={(e) => {
          const start = touchX.current;
          touchX.current = null;
          if (start == null) return;
          const dx = (e.changedTouches[0]?.clientX ?? start) - start;
          if (Math.abs(dx) > 40) show(active + (dx < 0 ? 1 : -1));
        }}
      >
        <div key={active} className="sb-supporter-slide">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-black/8 bg-black/[0.035] sm:h-11 sm:w-11">
            <Icon className="h-5 w-5 text-black/70" aria-hidden="true" />
          </div>
          <p className="mt-4 text-[10px] font-semibold uppercase text-black/35 sm:mt-5">{slide.eyebrow}</p>
          <h4 className="mt-1.5 max-w-md text-[17px] font-semibold leading-snug text-black sm:text-xl">{slide.title}</h4>
          <p className="mt-2 max-w-lg text-[13px] leading-relaxed text-black/50">{slide.body}</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-black/8 px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Choose a benefit">
          {supporterSlides.map((item, index) => (
            <button
              key={item.eyebrow}
              type="button"
              role="tab"
              aria-selected={active === index}
              aria-label={`Show benefit ${index + 1}: ${item.eyebrow}`}
              onClick={() => show(index)}
              className={`h-1.5 rounded-full transition-all duration-300 ${active === index ? "w-7 bg-black" : "w-1.5 bg-black/15 hover:bg-black/30"}`}
            />
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => show(active - 1)} aria-label="Previous benefit" className="flex h-8 w-8 items-center justify-center rounded-full text-black/45 transition hover:bg-black/5 hover:text-black">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-9 text-center text-[11px] tabular-nums text-black/30">{active + 1} / {supporterSlides.length}</span>
          <button type="button" onClick={() => show(active + 1)} aria-label="Next benefit" className="flex h-8 w-8 items-center justify-center rounded-full text-black/45 transition hover:bg-black/5 hover:text-black">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}


function Field({ label, hint, htmlFor, count, children }: { label: string; hint?: string; htmlFor: string; count?: string; children: React.ReactNode }) {
  return (
    <div className="ap-field">
      <div className="ap-label"><label htmlFor={htmlFor}>{label}</label>{count && <span>{count}</span>}</div>
      {children}
      {hint && <p id={`${htmlFor}-hint`}>{hint}</p>}
    </div>
  );
}

function FormStep({ title, sub, done, children }: { title: React.ReactNode; sub?: string; done: boolean; children: React.ReactNode }) {
  return (
    <section className="cs-step">
      <header className="cs-step-head">
        <span className={`cs-tick ${done ? "is-done" : ""}`} aria-hidden="true">{done && <Check size={14} strokeWidth={3} />}</span>
        <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
      </header>
      {children}
    </section>
  );
}

/** The two-step switcher in the page head. Details is always reachable; Install opens from the form. */
function StepPills({ step, onDetails }: { step: 1 | 2; onDetails: () => void }) {
  return (
    <ol className="ap-steps" aria-label="Application steps">
      <li aria-current={step === 1 ? "step" : undefined}>{step === 2 ? <button type="button" onClick={onDetails}><Check size={14} strokeWidth={3} aria-hidden="true" />Details</button> : <span>1. Details</span>}</li>
      <li aria-current={step === 2 ? "step" : undefined}><span>2. Install</span></li>
    </ol>
  );
}

function CopyableCode({ code, label = "HTML", tone = "neutral" }: { code: string; label?: string; tone?: "neutral" | "red" }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={`install-code ${tone === "red" ? "is-warning" : ""}`}>
      <div className="install-code-header">
        <span className="flex items-center gap-2 text-[11px] font-medium"><span aria-hidden="true" className="font-mono">&lt;/&gt;</span>{label}</span>
        <Button
          variant="ghost" size="sm"
          type="button"
          onClick={() => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
          className="install-code-copy"
        >
          {copied ? <><Check className="h-3 w-3" /> Copied!</> : <><Copy className="h-3 w-3" /> Copy code</>}
        </Button>
      </div>
      <div className="install-code-body" tabIndex={0} aria-label={`${label} code`}>
        <pre className="whitespace-pre font-mono text-xs leading-7">{code}</pre>
      </div>
    </div>
  );
}

/** "Copy prompt" card for non-technical users who build with an AI agent (Lovable, Cursor, v0…). */
function AgentPromptCard({ prompt }: { prompt: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="install-agent mt-4">
      <span className="install-agent-icon"><Sparkles className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">Let your AI agent install it</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Using Lovable, Cursor or Claude Code? Copy the prompt, then publish your site to verify the install.
        </p>
      </div>
      <Button variant="outline" size="sm"
        type="button"
        onClick={() => { navigator.clipboard.writeText(prompt); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
        className="install-agent-copy shrink-0 text-xs"
      >
        {copied ? <><Check className="h-3 w-3" /> Copied!</> : <><Copy className="h-3 w-3" /> Copy prompt</>}
      </Button>
    </div>
  );
}

function GuideItem({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="install-guide-item group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 text-sm font-medium text-foreground">
        <span>{title}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-5 text-[13px] leading-relaxed text-muted-foreground space-y-1.5">
        {children}
      </div>
    </details>
  );
}


const DRAFT_KEY = "startupbar:apply-draft";

// The draft lives in localStorage so it survives the Dodo payment round-trip
// (new tab, restored session, coming back later). sessionStorage is still read
// as a fallback for anyone mid-flow when this shipped.
function readRawDraft(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(DRAFT_KEY) ?? sessionStorage.getItem(DRAFT_KEY);
  } catch { return null; }
}

function writeDraft(value: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(value)); } catch { /* ignore */ }
}

function clearDraft() {
  if (typeof window === "undefined") return;
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
  try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
}

// Install IDs are pinned per exact site path and survive draft clears / failed
// attempts. Root sites keep their legacy host key, while separate products on
// one domain (for example /pinforge and /buildwhatter) need distinct IDs.
const INSTALL_IDS_KEY = "startupbar:install-ids";

function readInstallIds(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(INSTALL_IDS_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch { return {}; }
}

// Returns the pinned install ID for this site, creating and persisting one on
// the first attempt. Falls back to `fallback` when the URL isn't parseable yet.
function pinnedInstallId(rawUrl: string, fallback: string, siteChanged: boolean, restoredSiteUrl: string, explicitReturnId: boolean): string {
  const map = readInstallIds();
  const { key, id } = resolvePinnedInstallId({ rawUrl, fallback, savedIds: map, siteChanged, restoredSiteUrl, explicitReturnId });
  if (!key) return id;
  map[key] = id;
  try { localStorage.setItem(INSTALL_IDS_KEY, JSON.stringify(map)); } catch { /* ignore */ }
  return id;
}

import { PlanOptions, OrderDock, OrderSummary } from "@/components/apply/PlanPicker";
import { DeviceStage, StageRail } from "@/components/apply/DeviceStage";
import { WidgetBarMock } from "@/components/apply/WidgetBarMock";
import { PhoneStatus } from "@/components/apply/DeviceFrames";
import { parsePlan, listingKind, type CheckoutPlan } from "@/lib/checkout-plans";
import { planHasPaidAddOns } from "@/lib/checkout-order";
import { createOrderCheckout, confirmOrderPayment } from "@/lib/checkout-order.functions";
import type { PreviewFocus } from "@/lib/apply-preview-slides";

function readDraft(): { step: 1 | 2; name: string; url: string; desc: string; startupId: string } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = readRawDraft();
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const sid = typeof parsed.startupId === "string" && UUID_RE.test(parsed.startupId) ? parsed.startupId : "";
    return {
      step: parsed.step === 2 ? 2 : 1,
      name: parsed.name ?? "",
      url: parsed.url ?? "",
      desc: parsed.desc ?? "",
      startupId: sid,
    };
  } catch { return null; }
}


function readInitialFromUrl() {
  if (typeof window === "undefined") return { step: 1 as 1 | 2, name: "", url: "", desc: "", paid: false, paymentId: "", resubmitId: "", startupId: "" };
  const p = new URLSearchParams(window.location.search);
  const draft = readDraft();
  const urlSid = p.get("sid") ?? "";
  const sidFromUrl = UUID_RE.test(urlSid) ? urlSid : "";
  if (p.get("paid") === "true") {
    // On return from Dodo, prefer sessionStorage draft over URL params so
    // we don't need to leak PII (name/url/desc) through the return URL.
    return {
      step: 2 as 1 | 2,
      name: draft?.name ?? p.get("name") ?? "",
      url: draft?.url ?? p.get("url") ?? "",
      desc: draft?.desc ?? p.get("desc") ?? "",
      paid: true,
      paymentId: p.get("payment_id") ?? "",
      resubmitId: "",
      startupId: sidFromUrl || draft?.startupId || "",
    };
  }
  // Desktop handoff from the "email me my snippet" email: restore the details
  // and pin the emailed install ID so the pasted snippet matches.
  if (p.get("resume") === "1" && sidFromUrl) {
    const resumed = {
      step: 2 as 1 | 2, name: (p.get("name") ?? "").slice(0, 80), url: (p.get("url") ?? "").slice(0, 200),
      desc: (p.get("desc") ?? "").slice(0, 300), category: p.get("cat") ?? "", quote: "",
      placement: p.get("placement") === "bottom" ? "bottom" : "top", mode: "widget", startupId: sidFromUrl,
    };
    writeDraft(resumed);
    const key = siteInstallKey(resumed.url);
    if (key) {
      const map = readInstallIds();
      map[key] = sidFromUrl;
      try { localStorage.setItem(INSTALL_IDS_KEY, JSON.stringify(map)); } catch { /* ignore */ }
    }
    window.history.replaceState({}, "", "/apply");
    return { step: 2 as 1 | 2, name: resumed.name, url: resumed.url, desc: resumed.desc, paid: false, paymentId: "", resubmitId: "", startupId: sidFromUrl };
  }
  const resubmitId = p.get("resubmit") ?? "";
  if (resubmitId) {
    return { step: 2 as 1 | 2, name: "", url: "", desc: "", paid: false, paymentId: "", resubmitId, startupId: "" };
  }
  if (draft) {
    return { step: draft.step, name: draft.name, url: draft.url || (p.get("url") ?? ""), desc: draft.desc, paid: false, paymentId: "", resubmitId: "", startupId: draft.startupId };
  }
  // No draft and no URL param: fall back to a site stashed before sign-in
  // (set on the landing page when a logged-out visitor hit the arrow).
  let pendingUrl = p.get("url") ?? "";
  if (!pendingUrl) {
    try {
      pendingUrl = sessionStorage.getItem("startupbar:apply-url") ?? "";
      if (pendingUrl) sessionStorage.removeItem("startupbar:apply-url");
    } catch { /* ignore */ }
  }
  return { step: 1 as 1 | 2, name: "", url: pendingUrl, desc: "", paid: false, paymentId: "", resubmitId: "", startupId: "" };
}


function Apply() {
  const navigate = useNavigate();
  const initial = (typeof window !== "undefined" ? readInitialFromUrl() : { step: 1 as 1 | 2, name: "", url: "", desc: "", paid: false, paymentId: "", resubmitId: "", startupId: "" });
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [signInOpen, setSignInOpen] = useState(false);
  // True once a guest pressed Continue: as soon as they are signed in, go on to
  // the install step. Google and the emailed link come back with ?continue=1.
  const [continueAfterSignIn, setContinueAfterSignIn] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("continue") === "1");
  const [step, setStep] = useState<1 | 2>(initial.step);
  const [installMethod, setInstallMethod] = useState<"agent" | "manual">("agent");
  const [name, setName] = useState(initial.name);
  const [url, setUrl] = useState(initial.url);
  const [desc, setDesc] = useState(initial.desc);
  const [category, setCategory] = useState<string>(() => {
    try { const value = JSON.parse(readRawDraft() ?? "{}").category; return isStartupCategory(value) ? value : ""; } catch { return ""; }
  });
  const [quote, setQuote] = useState(() => {
    if (typeof window === "undefined") return "";
    try { return JSON.parse(readRawDraft() ?? "{}")?.quote ?? ""; } catch { return ""; }
  });
  const [placement, setPlacement] = useState<"top" | "bottom">(() => {
    if (typeof window === "undefined") return "top";
    try { return JSON.parse(readRawDraft() ?? "{}")?.placement === "bottom" ? "bottom" : "top"; } catch { return "top"; }
  });
  const saveTracking = useServerFn(saveSignupTracking);
  const checkNewsletterDates = useServerFn(getNewsletterBookedDates);
  const [tracking, setTracking] = useState<SignupTrackingDraft>(() => {
    try { return JSON.parse(readRawDraft() ?? '{}').tracking ?? emptySignupDraft; } catch { return emptySignupDraft; }
  });
  // "widget" = show the bar on your own site (free). "supporter" = pay yearly
  // instead of showing the bar; the snippet is optional and only powers the
  // founder's own dashboard stats.
  const [mode, setMode] = useState<"widget" | "supporter">(() => {
    if (typeof window === "undefined") return "widget";
    try { return JSON.parse(readRawDraft() ?? "{}")?.mode === "supporter" ? "supporter" : "widget"; } catch { return "widget"; }
  });
  const isSupporter = mode === "supporter";
  const [plan, setPlan] = useState<CheckoutPlan>(() => {
    if (typeof window === "undefined") return parsePlan(null);
    try { const d = JSON.parse(readRawDraft() ?? "{}"); return d.plan ? parsePlan(d.plan) : parsePlan(d.mode === "supporter" ? { base: "supporter" } : null); } catch { return parsePlan(null); }
  });

  const [previewFocus, setPreviewFocus] = useState<PreviewFocus | undefined>();
  const previewClickUntil = useRef(0);
  function focusSelectedPreview(focus: PreviewFocus) {
    previewClickUntil.current = performance.now() + 700;
    setPreviewFocus(focus);
  }
  useEffect(() => {
    if (step !== 1) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (performance.now() < previewClickUntil.current) return;
        const header = document.querySelector(".site-top") ?? document.querySelector(".site-header");
        const boundary = (header?.getBoundingClientRect().bottom ?? 140) + 180;
        let focus: PreviewFocus = "site";
        document.querySelectorAll<HTMLElement>('[data-preview-section][data-preview-selected="true"]').forEach((section) => {
          if (section.getBoundingClientRect().top > boundary) return;
          const value = section.dataset.previewSection;
          if (value === "site" || value === "clicks" || value === "newsletter") focus = value;
        });
        setPreviewFocus(focus);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, [step]);
  const [resubmitId, setResubmitId] = useState<string>(initial.resubmitId);
  const [startupId, setStartupId] = useState<string>(() => initial.resubmitId || initial.startupId || crypto.randomUUID());
  const [copied, setCopied] = useState(false);
  const [verifyStatus, setVerifyStatus] = useState<"idle" | "checking" | "live" | "csp" | "csp-frame" | "csp-img" | "not-found" | "track" | "error">("idle");
  const [verifyMsg, setVerifyMsg] = useState("");

  const [loading, setLoading] = useState(false);
  const [existingCount, setExistingCount] = useState(0);
  const [hasPrepaid, setHasPrepaid] = useState(false);
  const orderPaid = useRef<{ listing: boolean } | null>(null);
  const createOrder = useServerFn(createOrderCheckout);
  const confirmOrder = useServerFn(confirmOrderPayment);
  const listing = listingKind({ existingCount, hasPrepaid, resubmit: !!resubmitId });
  const addOns = !resubmitId && planHasPaidAddOns(plan);
  const payNow = !isSupporter && (addOns || listing === "additional");
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [verifyingPayment, setVerifyingPayment] = useState(initial.paid && !!initial.paymentId);
  const [autoSubmitPending, setAutoSubmitPending] = useState(false);
  // True when a payment came back verified but we have no usable draft to submit.
  const [paidNeedsForm, setPaidNeedsForm] = useState(false);

  // Reuse the same install ID for a given site across attempts/sessions, so the
  // snippet the founder already pasted keeps matching their listing. Changing
  // to another product path starts a fresh installation instead of carrying
  // the previous product's ID into the duplicate-submission guard.
  const lastInstallKey = useRef(siteInstallKey(url));
  const restoredInstall = useRef({ url: initial.url, id: initial.startupId, explicitReturn: initial.paid });
  useEffect(() => {
    if (resubmitId) return;
    const nextKey = siteInstallKey(url);
    const siteChanged = lastInstallKey.current !== nextKey;
    lastInstallKey.current = nextKey;
    const restored = restoredInstall.current;
    const isRestoredId = startupId === restored.id;
    const pinned = pinnedInstallId(url, startupId, siteChanged, isRestoredId ? restored.url : "", isRestoredId && restored.explicitReturn);
    if (pinned !== startupId) setStartupId(pinned);
  }, [url, resubmitId, startupId]);


  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setAuthed(!!data.user);
      setAccountEmail(data.user?.email ?? null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthed(!!session?.user);
      setAccountEmail(session?.user.email ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Funnel breadcrumbs: without these, an application that is started and
  // abandoned leaves no trace at all.
  useEffect(() => { trackFunnel("apply_opened"); }, []);
  useEffect(() => { trackFunnel("apply_step", { step, name, url }); }, [step, name, url]);

  // Never allow step 2 without an authenticated session — it gates the script + submission.
  useEffect(() => {
    if (authed === false && step === 2) setStep(1);
  }, [authed, step]);


  async function refreshGateData(userId: string) {
    const [{ count }, { data: prepaid }] = await Promise.all([
      supabase.from("startups").select("id", { count: "exact", head: true }).eq("user_id", userId).neq("status", "rejected"),
      supabase.from("payments").select("id").eq("user_id", userId).eq("status", "succeeded").is("consumed_at", null).limit(1),
    ]);
    setExistingCount(count ?? 0);
    setHasPrepaid((prepaid?.length ?? 0) > 0);
    return { count: count ?? 0, prepaid: (prepaid?.length ?? 0) > 0 };
  }

  useEffect(() => {
    const u = new URL(window.location.href);
    if (!u.searchParams.has("continue")) return;
    u.searchParams.delete("continue");
    window.history.replaceState({}, "", u.pathname + u.search + u.hash);
  }, []);

  // Signed in from the popup (or back from Google): close it and carry on.
  useEffect(() => {
    if (!authed) return;
    setSignInOpen(false);
    if (!continueAfterSignIn) return;
    setContinueAfterSignIn(false);
    trackFunnel("apply_step", { moment: "auth_done", name, url });
    void (async () => {
      const { data } = await supabase.auth.getUser();
      const gate = data.user ? await refreshGateData(data.user.id).catch(() => null) : null;
      // As a guest they saw "first listing is free"; be upfront if it isn't.
      if (gate && gate.count > 0 && !gate.prepaid && plan.base !== "supporter") {
        toast.info(`You already have a startup listed, so this one is ${usd(offerUsd(ADDITIONAL_LISTING_PRICE_USD))}. You pay only when you submit.`, { duration: 9000 });
      }
      await confirmPlan();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed, continueAfterSignIn]);

  useEffect(() => {
    if (!authed) return;
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) refreshGateData(data.user.id);
    });
  }, [authed]);

  // Load existing rejected startup when resubmitting: fills form + reuses same startup ID/embed.
  useEffect(() => {
    if (!authed || !resubmitId) return;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { data, error } = await supabase
        .from("startups")
        .select("id, name, website_url, description, category, founder_quote, widget_placement, status, user_id")
        .eq("id", resubmitId)
        .maybeSingle();
      if (error || !data || data.user_id !== u.user.id) {
        setResubmitId("");
        setStep(1);
        window.history.replaceState({}, "", "/apply");
        toast.error("Couldn't load that startup for resubmission.");
        return;
      }
      if (data.status !== "rejected") {
        setResubmitId("");
        setStep(1);
        window.history.replaceState({}, "", "/apply");
        toast.info("That startup isn't rejected — no resubmission needed.");
        return;
      }
      setName(data.name);
      setUrl(data.website_url);
      setDesc(data.description);
      setCategory(data.category ?? "");
      setQuote(data.founder_quote ?? "");
      setPlacement(data.widget_placement === "bottom" ? "bottom" : "top");
      setStartupId(data.id);
      setStep(2);
      // Script was already installed for this ID — verify automatically with the fetched URL.
      checkInstallation(data.website_url);
    })();
  }, [authed, resubmitId]);

  // Verify payment server-side once on return from Dodo, then auto-submit.
  // Retries a few times because Dodo can be a beat slow to mark succeeded,
  // and the webhook is the authoritative fallback if this path fails.
  useEffect(() => {
    if (!initial.paid) return;
    if (!initial.paymentId) {
      window.history.replaceState({}, "", "/apply");
      setVerifyingPayment(false);
      return;
    }
    let cancelled = false;
    (async () => {
      let ok = false;
      // Combined add-on orders confirm through their own server check first.
      for (let attempt = 0; attempt < 4 && !cancelled; attempt++) {
        const r = await confirmOrder({ data: { paymentId: initial.paymentId } }).catch(() => ({ status: "error" as const }));
        if (r.status === "not_order") break;
        if (r.status === "paid") { ok = true; orderPaid.current = { listing: !!r.listing }; break; }
        await new Promise((res) => setTimeout(res, 1500 * (attempt + 1)));
      }
      for (let attempt = 0; attempt < 4 && !cancelled && !orderPaid.current; attempt++) {
        const { data, error } = await supabase.functions.invoke("verify-dodo-payment", {
          body: { payment_id: initial.paymentId },
        });
        if (cancelled) return;
        if (!error && data?.ok) { ok = true; break; }
        // Backoff: 1.5s, 3s, 4.5s, 6s.
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      }
      if (cancelled) return;
      // Even when our own verification didn't confirm in time, the Dodo webhook
      // may have already recorded the payment — refresh and let the auto-submit
      // path (which polls for the credit) decide.
      const { data: u } = await supabase.auth.getUser();
      if (u.user) await refreshGateData(u.user.id).catch(() => {});
      window.history.replaceState({}, "", "/apply");
      setVerifyingPayment(false);
      if (!ok) {
        toast.info(
          "Payment received — finishing your listing. This can take a few seconds.",
          { duration: 6000 },
        );
      }
      setAutoSubmitPending(true);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // After payment is verified, auto-submit — but never fail silently.
  useEffect(() => {
    if (!autoSubmitPending) return;
    if (loading) return;

    // No usable draft (lost across the payment round-trip) — don't attempt a
    // doomed submit; send them back to step 1 with a recovery banner.
    if (!name.trim() || !url.trim() || !desc.trim()) {
      setAutoSubmitPending(false);
      setPaidNeedsForm(true);
      setStep(1);
      return;
    }

    if (hasPrepaid || (orderPaid.current && !orderPaid.current.listing)) {
      setAutoSubmitPending(false);
      onSubmit();
      return;
    }

    // Credit not visible yet (webhook race) — poll briefly, then stop with a
    // clear message instead of waiting forever.
    let stopped = false;
    const poll = setInterval(async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!stopped && u.user) await refreshGateData(u.user.id).catch(() => {});
    }, 3000);
    const timeout = setTimeout(() => {
      stopped = true;
      clearInterval(poll);
      setAutoSubmitPending(false);
      setPaidNeedsForm(true);
      toast.info("Payment received. Hit Submit to finish — you won't be charged again.", {
        duration: 10000,
      });
    }, 18000);
    return () => { stopped = true; clearInterval(poll); clearTimeout(timeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSubmitPending, hasPrepaid, loading, name, url, desc]);


  // Return from the supporter checkout: create the listing, then confirm the
  // subscription so the paid year lands on it.
  const supporterHandled = useRef(false);
  useEffect(() => {
    if (typeof window === "undefined" || !authed || supporterHandled.current) return;
    const p = new URLSearchParams(window.location.search);
    if (p.get("supporter") !== "1") return;
    const subId = p.get("subscription_id") ?? "";
    supporterHandled.current = true;
    window.history.replaceState({}, "", "/apply");
    if (!subId) return;
    if (!name.trim() || !url.trim() || !desc.trim()) {
      setPaidNeedsForm(true);
      setStep(1);
      return;
    }
    setMode("supporter");
    onSubmit({ supporterSubscriptionId: subId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed, name, url, desc]);

  // Persist draft so the form survives the sign-in round-trip.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (resubmitId) return; // resubmits are URL-driven — don't overwrite the fresh-apply draft
    if (!name && !url && !desc && !quote) return;
    writeDraft({ step, name, url, desc, category, quote, placement, mode, startupId, tracking, plan });
  }, [step, name, url, desc, category, quote, placement, mode, resubmitId, startupId, tracking, plan]);

  // Supporters get a tracking-only snippet: it renders nothing, no bar, no
  // layout shift — it only powers their own dashboard stats.
  // The fallback link stays in the static HTML so search crawlers (which never
  // run JavaScript) still register a backlink from every partner site. It is
  // visually hidden and never affects the page layout.
  const fallbackLink = `<a href="https://startupbar.co" target="_blank" rel="noopener" style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0">StartupBar</a>`;
  const snippet = isSupporter
    ? `<script async src="https://startupbar.co/widget/loader.js" data-startup-id="${startupId}" data-mode="track"></script>\n${fallbackLink}`
    : `<script async src="https://startupbar.co/widget/loader.js" data-startup-id="${startupId}"></script>\n${fallbackLink}`;

  // Ready-to-paste prompt for founders who build with an AI agent (Lovable, Cursor, v0…).
  const agentPrompt = isSupporter
    ? [
        "Add the StartupBar analytics snippet to my website.",
        "",
        "1. Paste this code inside the <head> tag of every page:",
        `   ${snippet}`,
        "",
        "2. It renders nothing on the page — no bar, no banner, no layout change.",
        "   Do NOT add any CSS, padding or offsets for it.",
        "   The small hidden link is required: keep it exactly as-is.",
        "",
        "3. If the site has a Content-Security-Policy, add:",
        "   script-src https://startupbar.co;",
        "",
        "4. Do not change anything else on the site.",
        "",
        "IMPORTANT: Make sure to publish the website after installing the code.",
        "Publishing is required so the installation can be detected and verified.",
      ].join("\n")
    : [
    "Add the StartupBar widget to my website.",
    "",
    "1. Paste this code inside the <head> tag of every page:",
    `   ${snippet}`,
    "   The small hidden link is required: keep it exactly as-is.",
    "",
    ...(placement === "bottom"
      ? [
          "2. The widget is a 36px bar pinned to the very bottom of the page. It reserves",
          "   its own space automatically, so do NOT add any extra CSS, padding or offsets.",
          "   Only make sure nothing else of mine is fixed to the bottom of the screen",
          "   (cookie banners, chat bubbles); if something is, lift it by 36px.",
        ]
      : [
          "2. The widget is a 36px bar pinned to the very top of the page. The loader already",
          "   shifts most fixed/sticky headers down automatically. Only if my header still",
          "   hides behind the bar, push it down by 36px (e.g. header { top: 36px }).",
        ]),
    "",
    "3. If the site has a Content-Security-Policy, add these directives:",
    "   script-src https://startupbar.co;",
    "   frame-src https://startupbar.co;",
    "   img-src 'self' data: https://www.google.com https://*.googleusercontent.com;",
    "",
    "4. Do not change anything else on the site.",
  ].join("\n");


  function copySnippet() {
    navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function openPlans(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({ name, website_url: url, description: desc, category, founder_quote: quote });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid input");
      // The category picker has no native validation, so bring the founder to it.
      if (parsed.error.issues[0]?.path[0] === "category") document.getElementById("ap-category")?.focus();
      return;
    }
    confirmPlan();
  }

  async function validateNewsletterSelection() {
    if (!plan.newsletter || plan.base === "supporter") return true;
    try {
      const booked = await checkNewsletterDates();
      if (!plan.newsletterDate || !isNewsletterDateAvailable(parseISO(plan.newsletterDate), booked)) {
        toast.error("Please choose an available Sunday for your newsletter spot.");
        return false;
      }
      return true;
    } catch {
      toast.error("We could not check newsletter availability. Please try again.");
      return false;
    }
  }

  async function confirmPlan() {
    if (!(await validateNewsletterSelection())) return;
    const m = plan.base === "supporter" ? "supporter" : "widget";
    setMode(m);
    goToStep2(m);
  }

  function openSignIn() {
    trackFunnel("apply_step", { moment: "auth_opened", name, url });
    setSignInOpen(true);
  }

  function onSignInOpenChange(open: boolean) {
    setSignInOpen(open);
    if (open || authed) return;
    setContinueAfterSignIn(false);
    trackFunnel("apply_step", { moment: "auth_closed", name, url });
  }

  function goToStep2(mode: "widget" | "supporter") {
    const parsed = schema.safeParse({ name, website_url: url, description: desc, category, founder_quote: quote });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    trackFunnel("apply_step", { moment: "continue_pressed", name, url });
    if (!authed) {
      // Save the draft, then sign in right here. The install step opens by itself afterward.
      writeDraft({ step: 1, name, url, desc, category, quote, placement, mode, startupId, tracking, plan });
      setContinueAfterSignIn(true);
      openSignIn();
      return;
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
    // Save the in-progress application so admins can see founders who stop at install.
    if (!resubmitId && startupId) {
      void supabase.auth.getUser().then(({ data: u }) => {
        if (!u.user) return;
        return supabase.from("application_drafts").upsert({
          user_id: u.user.id, startup_id: startupId, name, website_url: url,
          description: desc, category: category || null, placement, mode, checkout_plan: plan, updated_at: new Date().toISOString(),
        });
      });
    }
  }

  async function handleOrderPayment() {
    if (!orderPaid.current && !(await validateNewsletterSelection())) return;
    setPaymentLoading(true);
    writeDraft({ step: 2, name, url, desc, category, quote, placement, mode, startupId, plan });
    const returnUrl = `${window.location.origin}/apply?paid=true&sid=${encodeURIComponent(startupId)}`;
    const r = await createOrder({ data: { startupId, plan, returnUrl } }).catch(() => ({ ok: false as const, reason: "error" as const }));
    setPaymentLoading(false);
    if (r.ok) { window.location.href = r.paymentLink; return; }
    const msg: Record<string, string> = {
      date_taken: "That Sunday was just booked. Please pick another date.",
      addons_unavailable: "Paid boosts are not open yet. Choose Free to submit now, or try again soon.",
      already_submitted: "This startup is already submitted.",
      nothing_to_pay: "Nothing to pay for this plan.",
      invalid: "Please check your plan and try again.",
      error: "Could not create payment session. Please try again.",
    };
    toast.error(msg[r.reason] ?? msg.error);
    if (r.reason === "date_taken") setStep(1);
  }

  async function handlePayment() {
    setPaymentLoading(true);
    // Persist the draft so we can restore state after Dodo redirects back —
    // we deliberately keep the return URL tiny (no PII in query string).
    writeDraft({ step: 2, name, url, desc, category, quote, placement, mode, startupId, plan });

    const { data: u } = await supabase.auth.getUser();
    const returnUrl = `${window.location.origin}/apply?paid=true&sid=${encodeURIComponent(startupId)}`;
    const { data, error } = await supabase.functions.invoke("create-dodo-checkout", {
      body: { email: u.user?.email, name: u.user?.user_metadata?.full_name, return_url: returnUrl },
    });
    setPaymentLoading(false);
    if (error || !data?.payment_link) {
      toast.error("Could not create payment session. Please try again.");
      return;
    }
    window.location.href = data.payment_link;
  }

  // Supporter membership: $999/year annual subscription. The listing row is
  // created after the buyer returns, then the subscription is confirmed and
  // stamped onto it.
  async function handleSupporterPayment() {
    setPaymentLoading(true);
    writeDraft({ step: 2, name, url, desc, category, quote, placement, mode: "supporter", startupId });

    const { data: u } = await supabase.auth.getUser();
    const returnUrl = `${window.location.origin}/apply?supporter=1&sid=${encodeURIComponent(startupId)}`;
    const { data, error } = await supabase.functions.invoke("create-dodo-checkout", {
      body: {
        kind: "supporter",
        startup_id: startupId,
        email: u.user?.email,
        name: u.user?.user_metadata?.full_name,
        return_url: returnUrl,
      },
    });
    setPaymentLoading(false);
    if (error || !data?.payment_link) {
      toast.error("Could not create payment session. Please try again.");
      return;
    }
    window.location.href = data.payment_link;
  }


  async function checkInstallation(targetUrl?: string) {
    const checkUrl = (targetUrl ?? url).trim();
    if (!checkUrl) return;
    setVerifyStatus("checking");
    setVerifyMsg("");
    try {
      const { data: sess } = await supabase.auth.getSession();
      let token = sess.session?.access_token;
      // getSession() can race with hydration on hard refresh; getUser()
      // awaits it and yields a real session if there is one.
      if (!token) {
        const { data: u } = await supabase.auth.getUser();
        if (u.user) token = (await supabase.auth.getSession()).data.session?.access_token;
      }
      const res = await fetch(`/api/public/verify-install?url=${encodeURIComponent(checkUrl)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.status === 401) {
        setVerifyStatus("error");
        setVerifyMsg("Session expired — please sign in again and retry the check.");
        return;
      }

      const json = await res.json();
      if (json.installed && json.trackMode && !isSupporter) {
        setVerifyStatus("track");
        setVerifyMsg('Your script has data-mode="track" (the No Bar Supporter mode), which hides the bar completely. Replace it with the snippet above and check again.');
      } else if (json.installed && json.cspFrameBlocked) {
        setVerifyStatus("csp-frame");
        setVerifyMsg("Your script loads, but your CSP is blocking the StartupBar iframe. Visitors see a broken frame where the bar should be.");
      } else if (json.installed && json.cspBlocked) {
        setVerifyStatus("csp");
        setVerifyMsg("Your site's Content-Security-Policy is blocking startupbar.co. Add the directives below and re-check.");
      } else if (json.installed && json.cspImgBlocked) {
        setVerifyStatus("csp-img");
        setVerifyMsg("Widget is live, but your CSP restricts external images — the featured startup's favicon may not render.");
      } else if (json.installed) {
        setVerifyStatus("live");
        setVerifyMsg("Script detected and running on your site.");
      } else if (json.error) {
        setVerifyStatus("error");
        setVerifyMsg(json.error);
      } else {
        setVerifyStatus("not-found");
        setVerifyMsg(json.commentedOut
          ? "Your code is there, but it's switched off inside a comment. Remove the <!-- and --> around it, publish, and check again."
          : "Not found yet — paste the snippet in your <head> and try again.");
      }
    } catch {
      setVerifyStatus("error");
      setVerifyMsg("Could not reach verification service.");
    }

  }

  async function onSubmit(opts?: { supporterSubscriptionId?: string }) {
    const supporterSub = opts?.supporterSubscriptionId;
    // A paid order already holds its newsletter date, so it reads as booked.
    if (!orderPaid.current && !(await validateNewsletterSelection())) { setStep(1); return; }
    setLoading(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const user_id = userData.user?.id;
      if (!user_id) { setLoading(false); navigate({ to: "/auth" }); return; }

      const validated = schema.safeParse({ name, website_url: url, description: desc, category, founder_quote: quote });
      if (!validated.success) {
        setLoading(false);
        setStep(1);
        toast.error(validated.error.issues[0]?.message ?? "Please fill in your startup details.");
        return;
      }
      const parsed = validated.data;
      const payload = { ...parsed, founder_quote: quote.trim() || null, widget_placement: placement };
      // Optional tracking must never hold a paid listing hostage.
      let trackingReady = tracking.enabled && tracking.consentAcknowledged;
      if (trackingReady && tracking.successPath.trim()) {
        try { normalizeSuccessPath(tracking.successPath); } catch { trackingReady = false; }
      }

      // Duplicate guard: the same listing can come back here twice (a second
      // payment, a refreshed return URL, a re-run auto-submit). Detect it
      // before consuming a credit or hitting the primary-key conflict, and
      // tell the founder plainly what happened to their money.
      async function handleDuplicate() {
        const { data: unconsumed } = await supabase
          .from("payments")
          .select("id")
          .eq("user_id", user_id!)
          .eq("status", "succeeded")
          .is("consumed_at", null)
          .limit(1);
        clearDraft();
        setLoading(false);
        setPaidNeedsForm(false);
        if ((unconsumed?.length ?? 0) > 0) {
          toast.success("Payment successful — but this startup is already submitted.", {
            description:
              "You haven't been charged twice for the same listing. The extra payment is saved as credit for your next listing, and we'll refund it on request — just reply to your receipt email.",
            duration: 12000,
          });
        } else {
          toast.info("This startup is already submitted.", {
            description: "We review every application within 24 hours — no need to submit again.",
            duration: 8000,
          });
        }
        navigate({ to: "/dashboard" });
      }

      if (!resubmitId) {
        const { data: dupe } = await supabase
          .from("startups")
          .select("id")
          .eq("user_id", user_id)
          .or(`id.eq.${startupId},website_url.eq.${parsed.website_url}`)
          .limit(1);
        if ((dupe?.length ?? 0) > 0) {
          await handleDuplicate();
          return;
        }
      }

      // Resubmit path: update the existing rejected row back to pending — no new row, no payment gate.
      if (resubmitId) {
        const { error: updErr } = await supabase
          .from("startups")
          .update({ ...payload, status: "pending", rejection_reason: null })
          .eq("id", resubmitId)
          .eq("user_id", user_id);
        setLoading(false);
        if (updErr) { toast.error(updErr.message); return; }
      } else {
        // If this is a paid additional listing, atomically consume one prepaid slot first.
        // Supporter memberships are paid separately, so they skip this gate.
        if (existingCount >= 1 && !supporterSub) {
          const { data: consumedId, error: consumeErr } = await supabase.rpc(
            "consume_prepaid_listing",
            { _user_id: user_id },
          );
          if (consumeErr || !consumedId) {
            setLoading(false);
            toast.error("No prepaid listing available. Please complete payment.");
            return;
          }
        }

        const { error } = await supabase.from("startups").insert(
          { id: startupId, user_id, ...payload }
        );
        if (error) {
          const isDupe = (error as { code?: string }).code === "23505" ||
            /duplicate key value/i.test(error.message);
          if (isDupe) { await handleDuplicate(); return; }
          setLoading(false);
          toast.error(error.message);
          return;
        }
        setLoading(false);
      }

      // Deliver any paid clicks/newsletter spot now that the listing exists.
      await supabase.rpc("fulfil_checkout_orders", { _startup_id: resubmitId || startupId }).then(() => {}, () => {});

      if (trackingReady) {
        try { await saveTracking({ data: { startupId: resubmitId || startupId, ...tracking } }); }
        catch { toast.info('Your application is saved. Finish optional signup tracking in your dashboard.'); }
      } else if (tracking.enabled) {
        toast.info('Your application is saved. Review the signup-complete page and privacy confirmation in your dashboard to enable tracking.');
      }

      // Supporter: stamp the paid year onto the listing we just created.
      if (supporterSub) {
        const { data: conf, error: confErr } = await supabase.functions.invoke("create-dodo-checkout", {
          body: { action: "confirm_supporter", subscription_id: supporterSub, startup_id: startupId },
        });
        if (confErr || (!conf?.activated && !conf?.pending)) {
          toast.info("Checkout completed — we're confirming your Supporter membership.", { duration: 8000 });
        }
      }


      supabase.functions.invoke("send-email", { body: { type: "startup-submitted", data: { email: userData.user!.email, name: userData.user!.user_metadata?.full_name ?? "", startupName: parsed.name } } }).catch(() => {});
      supabase.functions.invoke("send-email", { body: { type: "admin-new-application", data: { startupName: parsed.name, startupUrl: parsed.website_url, description: parsed.description, applicantEmail: userData.user!.email } } }).catch(() => {});

      clearDraft();
      setPaidNeedsForm(false);
      toast.success("Application submitted!", {
        description: "We review every application within 24 hours. You'll get an email once you're approved.",
        duration: 6000,
        action: {
          label: "Go to dashboard",
          onClick: () => navigate({ to: "/dashboard" }),
        },
      });
      navigate({ to: "/dashboard" });
    } catch (err) {
      setLoading(false);
      toast.error(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }


  const finalizing = verifyingPayment || autoSubmitPending || (loading && (hasPrepaid || paidNeedsForm));

  return (
    <div className="min-h-dvh bg-white text-black">
      {finalizing && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-white/92 px-6 backdrop-blur-sm">
          <div className="w-full max-w-sm text-center">
            <div className="mx-auto mb-5 h-8 w-8 animate-spin rounded-full border-2 border-black/15 border-t-black" />
            <p className="text-lg font-semibold tracking-tight">
              {verifyingPayment ? "Confirming your payment…" : "Finishing your application…"}
            </p>
            <p className="mt-2 text-sm text-black/55">
              Payment received. Hold on a few seconds — we're submitting your listing and taking you to your dashboard. Don't close this tab.
            </p>
          </div>
        </div>
      )}
      <SiteHeader />

      <main>
      {(hasPrepaid || paidNeedsForm) && !resubmitId && (
        <div className="cs ap-paid">
          <div>
            <CheckCircle2 aria-hidden="true" />
            <p>
              <span className="font-medium">Your payment went through.</span>{" "}
              Finish your listing below to use it — you won't be charged again.
            </p>
          </div>
        </div>
      )}

      <ApplySignIn
        open={signInOpen} onOpenChange={onSignInOpenChange} next={continueAfterSignIn ? "/apply?continue=1" : "/apply"}
        name={continueAfterSignIn ? name : ""} url={url} desc={desc}
      />

      {step === 1 && (
        <div className="cs ap">
          <div className="cs-head">
            <div>
              <h1>List your startup</h1>
              <p className="ap-sub">Tell us about your product. We review every application within 24 hours.</p>
            </div>
            <StepPills step={1} onDetails={() => setStep(1)} />
          </div>

          <div className="cs-body ap-work">
            <div className="cs-form ap-form">
              <form onSubmit={openPlans}>
                <FormStep title="Your startup" done={name.trim().length >= 2 && !!url.trim() && !!category && desc.trim().length >= 10}>
                  {authed === false && (
                    <p className="ap-signin">Already have an account? <button type="button" onClick={openSignIn}>Sign in</button></p>
                  )}
                  <div className="ap-fields">
                    <Field label="Name" htmlFor="ap-name">
                      <input id="ap-name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your startup name" />
                    </Field>
                    <Field label="Website" htmlFor="ap-url">
                      <input
                        id="ap-url" required type="url" inputMode="url" autoCapitalize="none" value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        onBlur={() => {
                          const v = url.trim();
                          if (v && !v.startsWith("http://") && !v.startsWith("https://")) setUrl("https://" + v);
                        }}
                        placeholder="yourstartup.com"
                      />
                    </Field>
                    <Field label="Category" htmlFor="ap-category">
                      <StartupCategorySelect id="ap-category" value={category} onChange={setCategory} />
                    </Field>
                    <Field label="One-liner" htmlFor="ap-desc" count={`${desc.length}/100`} hint="What your product does, in plain English.">
                      <textarea id="ap-desc" aria-describedby="ap-desc-hint" required minLength={10} maxLength={100} rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Turn meeting notes into action items, automatically." />
                    </Field>
                    <Field label="Founder note (optional)" htmlFor="ap-quote" count={`${quote.length}/280`} hint="Why you're building this. It's shown on your public profile, and you can edit it later.">
                      <textarea id="ap-quote" aria-describedby="ap-quote-hint" maxLength={280} rows={3} value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="I built this after losing an hour every day to manual meeting notes." />
                    </Field>
                  </div>
                </FormStep>

                {plan.base !== "supporter" && (
                  <FormStep title="Where the bar sits" sub="On your own site. You can change this anytime." done>
                    <div className="ap-places" role="group" aria-label="Bar placement">
                      {([["top", "Top", "Earns you more free impressions"], ["bottom", "Bottom", "If it suits your layout better"]] as const).map(([p, label, note]) => (
                        <button key={p} type="button" onClick={() => setPlacement(p)} aria-pressed={placement === p}>
                          <span className={`ap-page is-${p}`} aria-hidden="true"><i /><b /><b /><b /></span>
                          <span><strong>{label}</strong><small>{note}</small></span>
                        </button>
                      ))}
                    </div>
                  </FormStep>
                )}

                <FormStep title={`Choose how ${name.trim() || "your startup"} grows`} sub="Free is genuinely free. Paid options only add reach." done>
                  <PlanOptions plan={plan} onChange={setPlan} startupName={name} onFocusPreview={focusSelectedPreview} listing={listing} guest={authed === false} />
                </FormStep>
                <OrderDock plan={plan} listing={listing} />
              </form>
              {authed === false && !isSupporter && (
                <div className="ap-handoff">
                  <EmailSnippetHandoff
                    startupId={startupId} name={name} url={url} desc={desc} category={category} placement={placement}
                    validate={() => {
                      const parsed = schema.safeParse({ name, website_url: url, description: desc, category, founder_quote: quote });
                      return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Fill in your startup details first");
                    }}
                  />
                </div>
              )}
            </div>
            <StageRail>
              <DeviceStage
                name={name} desc={desc} url={url} placement={placement} plan={plan} focus={previewFocus}
                laptop={<BarPreview name={name} url={url} desc={desc} placement={placement} noBar={plan.base === "supporter"} />}
                mobile={<BarPreview mobile name={name} url={url} desc={desc} placement={placement} noBar={plan.base === "supporter"} />}
              />
            </StageRail>
          </div>
        </div>
      )}


      {step === 2 && (

        <div className="cs ap">
          <div className="cs-head">
            <div>
              <h1>{isSupporter ? "Connect your analytics" : "Install StartupBar"}</h1>
              <p className="ap-sub">
                {isSupporter
                  ? "One invisible line. It shows nothing on your site and only unlocks your visitor map, visits and click stats. Skip it or add it later."
                  : "Add it to your website, check it's live, then submit your startup."}
              </p>
            </div>
            <StepPills step={2} onDetails={() => setStep(1)} />
          </div>
          <div className="cs-body install-layout">
          <div className="install-content min-w-0" role="region" aria-label="Installation steps">

          {isSupporter && (
            <p className="ap-signin">
              <strong className="font-medium text-foreground">If you skip it:</strong> your listing, rotation, profile, badge and network stats all work exactly the same. Only your visitor map and on-site stats stay locked.
            </p>
          )}

          <div className="install-workflow">
          <div className="install-step install-embed">
            <div className="install-step-heading"><span className="install-step-number">1</span><div>
              <h2>Add it to your website</h2>
              <p>Choose how you’d like to install.</p>
            </div></div>
            <div className="install-methods" role="group" aria-label="Installation method">
              <button type="button" aria-pressed={installMethod === "agent"} onClick={() => setInstallMethod("agent")}><Sparkles className="h-4 w-4" /> With an AI builder</button>
              <button type="button" aria-pressed={installMethod === "manual"} onClick={() => setInstallMethod("manual")}><span aria-hidden="true" className="font-mono">&lt;/&gt;</span> Paste code yourself</button>
            </div>
            {installMethod === "agent" ? <AgentPromptCard prompt={agentPrompt} /> : <>
              <p className="mt-5 text-sm text-muted-foreground">Paste this code inside your website’s <code className="font-mono text-foreground">&lt;head&gt;</code>, then publish your changes.</p>
              <CopyableCode code={snippet} />
            </>}
          {/* Install checklist card */}
          {!isSupporter && authed !== null && (
            <div className="install-handoff mt-5">
              <EmailSnippetHandoff
                startupId={startupId} name={name} url={url} desc={desc} category={category} placement={placement}
                accountEmail={accountEmail}
                validate={() => {
                  const parsed = schema.safeParse({ name, website_url: url, description: desc, category, founder_quote: quote });
                  return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Fill in your startup details first");
                }}
              />
            </div>
          )}
          </div>
            <div className="min-w-0">

            {/* Verify */}
            <div className="install-step install-verification">
              <div className="install-verify-row">
                <div className="install-step-heading"><span className="install-step-number">2</span><div className="min-w-0">
                  <h2>{isSupporter ? "Check your website (optional)" : "Check your website"}</h2>
                  <p className="break-all">We look for the live script on <strong>{url}</strong></p>
                </div></div>
                <Button variant="default"
                  onClick={() => checkInstallation()}
                  disabled={verifyStatus === "checking"}
                  className="install-verify-button shrink-0"
                >
                  {verifyStatus === "checking" ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking…</> : <><RefreshCw className="h-3.5 w-3.5" /> Check now</>}
                </Button>
              </div>

              {verifyStatus === "live" && (
                <div className="mt-4 flex items-start gap-2.5 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{verifyMsg}</span>
                </div>
              )}

              {verifyStatus === "csp" && (
                <div className="mt-4 space-y-3 rounded-lg bg-red-50 px-4 py-3.5 text-sm text-red-800">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-medium">Blocked by your Content-Security-Policy</p>
                      <p className="mt-0.5 text-[13px] text-red-800/80">The script is on your page, but your CSP disallows loading from <code className="rounded bg-red-100 px-1 py-0.5 font-mono text-[11px]">startupbar.co</code>. Add these directives (or merge them into your existing CSP), then re-check:</p>
                    </div>
                  </div>
                  <CopyableCode
                    tone="red"
                    label="CSP"
                    code={`script-src https://startupbar.co;\nframe-src  https://startupbar.co;`}
                  />
                </div>
              )}

              {verifyStatus === "csp-frame" && (
                <div className="mt-4 space-y-3 rounded-lg bg-red-50 px-4 py-3.5 text-sm text-red-800">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-medium">Your CSP is blocking the widget iframe</p>
                      <p className="mt-0.5 text-[13px] text-red-800/80">
                        Your script loads fine, but your Content-Security-Policy has no <code className="rounded bg-red-100 px-1 py-0.5 font-mono text-[11px]">frame-src</code> directive — so the browser falls back to <code className="rounded bg-red-100 px-1 py-0.5 font-mono text-[11px]">default-src 'self'</code> and blocks the StartupBar iframe. Your visitors currently see a <strong>broken frame icon</strong> where the bar should be. Merge these directives into your existing CSP, then re-check:
                      </p>
                    </div>
                  </div>
                  <CopyableCode
                    tone="red"
                    label="CSP"
                    code={`script-src 'self' https://startupbar.co;\nframe-src  https://startupbar.co;\nimg-src    'self' data: https://www.google.com https://*.googleusercontent.com;`}
                  />
                </div>
              )}

              {verifyStatus === "csp-img" && (
                <div className="mt-4 space-y-3 rounded-lg bg-amber-50 px-4 py-3.5 text-sm text-amber-900">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <div>
                      <p className="font-medium">Widget is live — but favicons may not render</p>
                      <p className="mt-0.5 text-[13px] text-amber-900/80">
                        Your CSP's <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">img-src</code> blocks external images. The bar itself renders, but the featured startup's favicon will show as a broken image. You can submit as-is, or fix it by adding these hosts to <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">img-src</code>:
                      </p>
                    </div>
                  </div>
                  <CopyableCode
                    tone="red"
                    label="CSP"
                    code={`img-src 'self' data: https://www.google.com https://*.googleusercontent.com;`}
                  />
                </div>
              )}


              {verifyStatus === "not-found" && (
                <div className="mt-4 rounded-lg bg-amber-50 px-4 py-3.5 text-sm text-amber-800">
                  <div className="flex items-start gap-2.5">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-medium">{verifyMsg}</p>
                      <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[12.5px] text-amber-900/75">
                        <li>Make sure it's on the exact URL above (not a subpage).</li>
                        <li>If you deploy through a CDN, purge the cache or hard-reload.</li>
                        <li>SPAs: hit the homepage once so the script mounts.</li>
                        <li>Check the tag lives in <code className="font-mono">&lt;head&gt;</code> or top of <code className="font-mono">&lt;body&gt;</code>.</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {verifyStatus === "track" && (
                <div role="alert" className="mt-3 flex items-start gap-2 text-sm text-red-700">
                  <span className="font-medium">{verifyMsg}</span>
                </div>
              )}
              {verifyStatus === "error" && (
                <div className="mt-4 flex items-start gap-2.5 rounded-lg bg-black/[0.03] px-4 py-3 text-sm text-black/60">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{verifyMsg}</span>
                </div>
              )}
            </div>

            </div>
            {/* Install guide */}
            <div className="install-step install-guide min-w-0">
              <div className="install-step-heading"><div>
              <h2>Need a hand?</h2>
              <p>Installation help and common questions.</p>
              </div></div>
              <div className="mt-4">
                <GuideItem title="Where to paste it">
                  <p><strong>Recommended:</strong> inside <code className="font-mono">&lt;head&gt;</code>. Works in <code className="font-mono">&lt;body&gt;</code> too.</p>
                  <ul className="mt-2 list-disc space-y-1 pl-4">
                    <li><strong>Next.js</strong> — <code className="font-mono">app/layout.tsx</code> inside <code className="font-mono">&lt;head&gt;</code>, or <code className="font-mono">pages/_document.tsx</code>.</li>
                    <li><strong>Astro</strong> — your top-level <code className="font-mono">Layout.astro</code> inside <code className="font-mono">&lt;head&gt;</code>.</li>
                    <li><strong>WordPress</strong> — <code className="font-mono">header.php</code>, or a "header scripts" plugin.</li>
                    <li><strong>Webflow</strong> — Project Settings → Custom Code → Head Code.</li>
                    <li><strong>Framer</strong> — Site Settings → Custom Code → Head.</li>
                    <li><strong>Plain HTML</strong> — anywhere inside <code className="font-mono">&lt;head&gt;</code>.</li>
                  </ul>
                </GuideItem>

                <GuideItem title="The bar matches your site automatically">
                  <p>The bar reads your site's background and text colors and blends itself in — including light and dark mode switches. Nothing to configure; the script tag from step 2 is all you need.</p>
                </GuideItem>

                {placement === "bottom" ? (
                  <GuideItem title="Keep the bar clear of floating elements">
                    <p>The widget is <strong>36px tall</strong> and pinned to the bottom of the page. The loader reserves that space for you, so no extra CSS is normally needed. If you have something else fixed to the bottom (cookie banner, chat bubble), lift it:</p>
                    <div className="mt-2">
                      <CopyableCode
                        code={`/* Lift a bottom-fixed element above the bar */\n.my-chat-bubble { bottom: 36px; }`}
                      />
                    </div>
                    <p className="mt-2 text-black/50">Your header needs no change with bottom placement.</p>
                  </GuideItem>
                ) : (
                  <GuideItem title="Keep your header from hiding behind the bar">
                    <p>The widget is <strong>36px tall</strong> and pinned to the top of the page. Our loader tries to shift <code className="font-mono">fixed</code>/<code className="font-mono">sticky</code> headers automatically, but if yours still sits underneath, add this CSS as a manual fallback:</p>
                    <div className="mt-2">
                      <CopyableCode
                        code={`/* Push a fixed/sticky header down */\nheader { top: 36px; }\n\n/* Or give the whole page breathing room */\nbody { padding-top: 36px; }`}
                      />
                    </div>
                    <p className="mt-2 text-black/50">On mobile, if the page appears to "jump" once on load, that's the auto-shift kicking in — setting the padding yourself removes the jump.</p>
                  </GuideItem>
                )}


                <GuideItem title="Troubleshooting">
                  <ul className="list-disc space-y-1.5 pl-4">
                    <li><strong>CSP blocks the script</strong> — add <code className="font-mono">script-src https://startupbar.co;</code> and <code className="font-mono">frame-src https://startupbar.co;</code>.</li>
                    <li><strong>SPA routing</strong> — the loader re-mounts on <code className="font-mono">pushState</code>, no extra work needed.</li>
                    <li><strong>Doesn't appear after deploy</strong> — hard-reload (Cmd/Ctrl + Shift + R) or purge your CDN cache.</li>
                    <li><strong>Remove the widget</strong> — just delete the <code className="font-mono">&lt;script&gt;</code> tag. No account changes needed.</li>
                    <li><strong>Still stuck?</strong> Email <a href="mailto:hello@startupbar.co" className="underline">hello@startupbar.co</a>.</li>
                  </ul>
                </GuideItem>
              </div>
            </div>
          </div>

          <div className="install-card">
            <ApplySignupTracking value={tracking} onChange={setTracking} startupId={startupId} />
          </div>
          </div>

          {(() => {
            const verified = verifyStatus === "live" || verifyStatus === "csp-img";
            const busy = loading || paymentLoading || verifyingPayment;
            const disabled = isSupporter ? busy : (!verified || busy);
            const onClick = isSupporter ? handleSupporterPayment : payNow ? (addOns ? handleOrderPayment : handlePayment) : () => onSubmit();
            const label = verifyingPayment ? "Verifying payment…"
              : loading ? "Submitting…"
              : paymentLoading ? "Opening secure checkout…"
              : isSupporter ? `Start ${SUPPORTER_TRIAL_DAYS}-day free trial`
              : payNow ? "Pay & submit"
              : "Submit application";
            const footnote = isSupporter
              ? `${SUPPORTER_TRIAL_DAYS} days free, then ${supporterAfterTrial(SUPPORTER_PRICE_USD)} including tax. Card required. Cancel before the trial ends to avoid a charge.`
              : !verified ? "Verify your install to continue. You only pay once the script is live."
              : payNow ? "Secure checkout by Dodo Payments. Boosts start when we approve your listing."
              : "Script verified. We review every listing within 24 hours.";
            return (
              <div className="install-rail">
                <OrderSummary plan={plan} listing={listing} onContinue={onClick} label={label} disabled={disabled} footnote={footnote}>
                  <div className="install-chip">
                    {url && <StartupFavicon url={url} name={name} size={40} className="rounded-[10px]" />}
                    <div><strong>{name}</strong><span>{url.replace(/^https?:\/\//, "")}</span></div>
                    <button type="button" onClick={() => setStep(1)}>Edit</button>
                  </div>
                </OrderSummary>
              </div>
            );
          })()}
          </div>
        </div>

      )}
      </main>
    </div>
  );
}

