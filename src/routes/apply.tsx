import { SiteHeader } from "@/components/SiteHeader";
import { ADDITIONAL_LISTING_PRICE_USD, LISTING_REFUND_DAYS, offerUsd, supporterPrice, usd } from "@/lib/checkout-plans";
import { OfferPrice } from "@/components/ClickPrice";
import { Button } from "@/components/ui/button";
import { StartupCategorySelect } from "@/components/StartupCategorySelect";
import { STARTUP_CATEGORIES, isStartupCategory } from "@/lib/startup-categories";
import { SUPPORTER_PRICES_USD } from "@/lib/supporter";
import { checkoutProblem } from "@/components/SupporterTerm";
import { supporterReturn } from "@/lib/supporter-return";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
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
import { NewsOptIn } from "@/components/apply/NewsOptIn";
import { getMyEmailPreferences, setMyEmailTopic } from "@/lib/email-preferences.functions";
import { SubmitReminder } from "@/components/apply/SubmitReminder";
import { BarRip } from "@/components/apply/BarRip";
import { InstallOptions } from "@/components/install/InstallOptions";
import { InstallCheckPanel } from "@/components/install/InstallCheckPanel";
import { InstallHelp } from "@/components/install/InstallHelp";
import { AppPhone, StoreMark } from "@/components/AppBits";
import { SiteOrApp, StoreFields, appDraft, appWebsite, draftLinks, switchKind, type AppDraft } from "@/components/apply/AppFields";
import { STORE_NAME, isAppOnly, parseAppLink, type Store } from "@/lib/app-links";
import { IDLE_CHECK, barIsLive, runInstallCheck, type InstallCheck } from "@/lib/install-check";
import { SiteFooter } from "@/components/SiteFooter";
import { EmailSnippetHandoff } from "@/components/EmailSnippetHandoff";
import { ApplySignIn } from "@/components/apply/ApplySignIn";
import { WhyLeft } from "@/components/apply/WhyLeft";
import { getNewsletterBookedDates } from "@/lib/newsletter-availability.functions";
import { isNewsletterDateAvailable } from "@/lib/newsletter-slots";
import { INSTALL_ID_RE as UUID_RE, resolvePinnedInstallId, siteInstallKey } from "@/lib/application-install-id";
import { APPLY_DRAFT_KEY as DRAFT_KEY } from "@/lib/apply-draft";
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
      { title: "Add your startup for free and get visitors — StartupBar" },
      { name: "description", content: "List your startup on StartupBar for free. Add one line of code, show other founders’ startups on your site, and yours is shown on theirs." },
      { property: "og:title", content: "Add your startup for free and get visitors — StartupBar" },
      { property: "og:description", content: "List your startup for free. You show other founders’ startups, and they show yours." },
      { property: "og:url", content: "https://startupbar.co/apply" },
    ],
    links: [{ rel: "canonical", href: "https://startupbar.co/apply" }],
  }),
  ssr: false,
  component: Apply,
});

const storeLink = (store: Store) => z.string().trim().transform((value, ctx) => {
  if (!value) return null;
  const link = parseAppLink(value);
  if (link?.store === store) return link.url;
  ctx.addIssue({ code: "custom", message: `Check your ${STORE_NAME[store]} link. It should open your app’s page.` });
  return z.NEVER;
});

const schema = z.object({
  name: z.string().trim().min(2).max(60),
  website_url: z.string().trim().min(1, "Add your website, or an App Store or Google Play link.").url().max(200),
  app_store_url: storeLink("apple"),
  play_store_url: storeLink("google"),
  description: z.string().trim().min(10).max(100),
  category: z.enum(STARTUP_CATEGORIES, { message: "Choose a startup category." }),
  founder_quote: z.string().trim().max(280).optional(),
});

function BarPreview({ name, url, desc, placement = "top", noBar = false, mobile = false, app }: { name: string; url: string; desc: string; placement?: "top" | "bottom"; noBar?: boolean; mobile?: boolean; app?: AppDraft }) {
  const displayName = name || (app?.only ? "Your app" : "Your Startup");
  const displayDesc = desc || "Your one-liner goes here";

  // Live site preview: as soon as what's typed looks like a real domain, load
  // the actual site inside the mock window (same behaviour as the home hero).
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  useEffect(() => {
    // An app without a website is shown the way people meet it: in the bar on a founder's site.
    const raw = app?.only ? "" : (url || "").trim().replace(/^@/, "").replace(/\s+/g, "");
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
  }, [url, app?.only]);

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

  const bar = <WidgetBarMock mobile={mobile} name={displayName} desc={displayDesc} url={app?.only && !app.icon ? "" : url} placement={placement} logoUrl={app?.icon} getApp={!!app && (app.only || (mobile && draftLinks(app).length > 0))} />;
  return (
    <div style={paletteStyle} className={`site-mock mock-blend ${mobile ? "is-phone" : ""}`}>
      {mobile ? <PhoneStatus /> : <div className="site-chrome"><i /><i /><i /><span>{previewHost}</span></div>}
      <div className="site-view" data-bar={noBar ? "none" : placement}>
        <div className="site-page">
          {previewUrl ? (
            <SitePreviewSurface url={previewUrl} heightCls="h-full" viewportWidth={mobile ? 390 : 1280} />
          ) : (
            <div className="site-ghost" aria-hidden><nav><i /><span /><span /><b /></nav><h3 /><h3 /><p /><p /><em /><section><i /><i /><i /></section></div>
          )}
        </div>
        <div className="site-bar" data-end={placement} aria-hidden={noBar}>{bar}</div>
        {noBar && <BarRip bar={bar} end={placement} />}
      </div>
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
    body: "Get the same top share as our biggest free members, without placing StartupBar on your own website.",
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
    body: "Switch to the free bar whenever you like. Cancelling stops renewal while your paid time continues.",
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
          <h3 className="mt-0.5 truncate text-base font-semibold text-black sm:text-lg">Supporter — <OfferPrice full={SUPPORTER_PRICES_USD.monthly} /> / month</h3>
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

/** The two-step switcher in the page head. Details is always reachable; Submit opens from the form. */
function StepPills({ step, onDetails }: { step: 1 | 2; onDetails: () => void }) {
  return (
    <ol className="ap-steps" aria-label="Application steps">
      <li aria-current={step === 1 ? "step" : undefined}>{step === 2 ? <button type="button" onClick={onDetails}><Check size={14} strokeWidth={3} aria-hidden="true" />Details</button> : <span>1. Details</span>}</li>
      <li aria-current={step === 2 ? "step" : undefined}><span>2. Submit</span></li>
    </ol>
  );
}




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
  // The "remind me" email opens the details instead. On the same browser the
  // saved draft is fuller (it knows the plan they picked), so that wins.
  const toDetails = p.get("step") === "1";
  if (p.get("resume") === "1" && toDetails && draft && draft.startupId === sidFromUrl) {
    window.history.replaceState({}, "", "/apply");
  } else if (p.get("resume") === "1" && sidFromUrl) {
    const resumed = {
      step: (toDetails ? 1 : 2) as 1 | 2, name: (p.get("name") ?? "").slice(0, 80), url: (p.get("url") ?? "").slice(0, 200),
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
    return { step: resumed.step, name: resumed.name, url: resumed.url, desc: resumed.desc, paid: false, paymentId: "", resubmitId: "", startupId: sidFromUrl };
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
  const [askWhy, setAskWhy] = useState(false);
  const closeWhy = useCallback(() => setAskWhy(false), []);
  const [reminderOpen, setReminderOpen] = useState(false);
  // True once a guest pressed Continue: as soon as they are signed in, go on to
  // the install step. Google and the emailed link come back with ?continue=1.
  const [continueAfterSignIn, setContinueAfterSignIn] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("continue") === "1");
  const [step, setStep] = useState<1 | 2>(initial.step);
  const [name, setName] = useState(initial.name);
  const [url, setUrl] = useState(initial.url);
  const [desc, setDesc] = useState(initial.desc);
  const [app, setAppState] = useState<AppDraft>(() => {
    try { return appDraft(JSON.parse(readRawDraft() ?? "{}").app, initial.url); } catch { return appDraft(null, initial.url); }
  });
  const appOnly = app.only;
  // An app without a website uses its store link as its address everywhere.
  const filledName = useRef("");
  const takeFoundName = useCallback((found: string) => { filledName.current = found; setName(found); }, []);
  const appId = draftLinks(app)[0]?.id;
  const setApp = useCallback((next: AppDraft) => {
    // Another app's icon and filled-in name must not stay behind.
    const changed = !!appId && draftLinks(next)[0]?.id !== appId;
    setAppState(changed ? { ...next, icon: "" } : next);
    if (changed) setName((n) => (n === filledName.current ? "" : n));
    setUrl((u) => appWebsite(next, u));
  }, [appId]);
  const appFound = useCallback((found: { name: string; icon: string }) => {
    setAppState((a) => ({ ...a, icon: found.icon }));
    setName((n) => (n.trim() && n !== filledName.current ? n : (filledName.current = found.name.slice(0, 60))));
  }, []);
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
  // A website and an app are different listings, so each keeps its own details.
  // While editing a listing they are the same one, so nothing is put away.
  function changeKind(only: boolean) {
    if (only === app.only) return;
    if (resubmitId) { setApp({ ...app, only }); return; }
    const { app: next, details } = switchKind(app, only, { name, url, desc, category, quote });
    setAppState(next);
    setName(details.name);
    setUrl(details.url);
    setDesc(details.desc);
    setCategory(isStartupCategory(details.category) ? details.category : "");
    setQuote(details.quote);
  }
  const saveTracking = useServerFn(saveSignupTracking);
  const checkNewsletterDates = useServerFn(getNewsletterBookedDates);
  const [tracking, setTracking] = useState<SignupTrackingDraft>(() => {
    try { return JSON.parse(readRawDraft() ?? '{}').tracking ?? emptySignupDraft; } catch { return emptySignupDraft; }
  });
  // "widget" = show the bar on your own site (free). "supporter" = pay
  // instead of showing the bar; the snippet is optional and only powers the
  // founder's own dashboard stats.
  const [mode, setMode] = useState<"widget" | "supporter">(() => {
    if (typeof window === "undefined") return "widget";
    try { return JSON.parse(readRawDraft() ?? "{}")?.mode === "supporter" ? "supporter" : "widget"; } catch { return "widget"; }
  });
  const isSupporter = mode === "supporter";
  const [pickedPlan, setPlan] = useState<CheckoutPlan>(() => {
    if (typeof window === "undefined") return parsePlan(null);
    // The pricing page can open Apply with Supporter already picked.
    const q = new URLSearchParams(window.location.search);
    if (q.get("plan") === "supporter") return parsePlan({ base: "supporter", term: q.get("term") });
    try { const d = JSON.parse(readRawDraft() ?? "{}"); return d.plan ? parsePlan(d.plan) : parsePlan(d.mode === "supporter" ? { base: "supporter" } : null); } catch { return parsePlan(null); }
  });

  // An app has no page for the bar, so it joins as a Supporter.
  const plan = useMemo<CheckoutPlan>(() => (appOnly && pickedPlan.base !== "supporter" ? { base: "supporter", term: pickedPlan.term } : pickedPlan), [appOnly, pickedPlan]);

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
  const [check, setCheck] = useState<InstallCheck>(IDLE_CHECK);

  const [loading, setLoading] = useState(false);
  const [existingCount, setExistingCount] = useState(0);
  const [hasPrepaid, setHasPrepaid] = useState(false);
  const orderPaid = useRef<{ listing: boolean } | null>(null);
  const createOrder = useServerFn(createOrderCheckout);
  const confirmOrder = useServerFn(confirmOrderPayment);
  const listing = listingKind({ existingCount, hasPrepaid, resubmit: !!resubmitId });
  const addOns = !resubmitId && planHasPaidAddOns(plan);
  // Offered only to people who are not getting our news yet.
  const [newsOffered, setNewsOffered] = useState(false);
  const [newsWanted, setNewsWanted] = useState(false);
  const [savingNews, setSavingNews] = useState(false);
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

  useEffect(() => {
    if (!authed) { setNewsOffered(false); return; }
    let current = true;
    getMyEmailPreferences().then((p) => { if (current) setNewsOffered(p.status !== "undeliverable" && !p.choices.news); }, () => {});
    return () => { current = false; };
  }, [authed]);

  // Load existing rejected startup when resubmitting: fills form + reuses same startup ID/embed.
  useEffect(() => {
    if (!authed || !resubmitId) return;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { data, error } = await supabase
        .from("startups")
        .select("id, name, website_url, description, category, founder_quote, widget_placement, status, user_id, app_store_url, play_store_url, logo_url")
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
      setAppState({ only: isAppOnly(data.website_url), apple: data.app_store_url ?? "", google: data.play_store_url ?? "", icon: data.logo_url ?? "" });
      setDesc(data.description);
      setCategory(data.category ?? "");
      setQuote(data.founder_quote ?? "");
      setPlacement(data.widget_placement === "bottom" ? "bottom" : "top");
      setStartupId(data.id);
      setStep(2);
      // Script was already installed for this ID — verify automatically with the fetched URL.
      if (!isAppOnly(data.website_url)) void checkInstallation({ url: data.website_url, startupId: data.id });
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
  // subscription so the paid time lands on it.
  const supporterHandled = useRef(false);
  useEffect(() => {
    if (typeof window === "undefined" || !authed || supporterHandled.current) return;
    const p = new URLSearchParams(window.location.search);
    if (p.get("supporter") !== "1") return;
    const { subscriptionId: subId, failed } = supporterReturn(p);
    supporterHandled.current = true;
    window.history.replaceState({}, "", "/apply");
    if (failed) {
      toast.error("Your payment didn't go through.", { description: "Nothing was submitted. Your details are saved, so you can try again or use another card.", duration: 12000 });
      return;
    }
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
    writeDraft({ step, name, url, desc, app, category, quote, placement, mode, startupId, tracking, plan });
  }, [step, name, url, desc, app, category, quote, placement, mode, resubmitId, startupId, tracking, plan]);

  function openPlans(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({ name, website_url: url, description: desc, category, founder_quote: quote, app_store_url: app.apple, play_store_url: app.google });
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
    setAskWhy(false);
    setSignInOpen(true);
  }

  function onSignInOpenChange(open: boolean) {
    setSignInOpen(open);
    if (open || authed) return;
    // Ask once per visit, and only people who had filled in their startup.
    if (continueAfterSignIn) {
      try {
        if (!sessionStorage.getItem("startupbar:why-left")) { sessionStorage.setItem("startupbar:why-left", "1"); setAskWhy(true); }
      } catch { /* storage blocked: don't ask, it could repeat */ }
    }
    setContinueAfterSignIn(false);
    trackFunnel("apply_step", { moment: "auth_closed", name, url });
  }

  function goToStep2(mode: "widget" | "supporter") {
    const parsed = schema.safeParse({ name, website_url: url, description: desc, category, founder_quote: quote, app_store_url: app.apple, play_store_url: app.google });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    trackFunnel("apply_step", { moment: "continue_pressed", name, url });
    if (!authed) {
      // Save the draft, then sign in right here. The install step opens by itself afterward.
      writeDraft({ step: 1, name, url, desc, app, category, quote, placement, mode, startupId, tracking, plan });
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
    writeDraft({ step: 2, name, url, desc, app, category, quote, placement, mode, startupId, plan });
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
    writeDraft({ step: 2, name, url, desc, app, category, quote, placement, mode, startupId, plan });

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

  // Supporter membership: a monthly or yearly subscription. The listing row is
  // created after the buyer returns, then the subscription is confirmed and
  // stamped onto it.
  async function handleSupporterPayment() {
    setPaymentLoading(true);
    writeDraft({ step: 2, name, url, desc, app, category, quote, placement, mode: "supporter", plan, startupId });

    const { data: u } = await supabase.auth.getUser();
    const returnUrl = `${window.location.origin}/apply?supporter=1&sid=${encodeURIComponent(startupId)}`;
    const { data, error } = await supabase.functions.invoke("create-dodo-checkout", {
      body: {
        kind: "supporter",
        term: plan.term ?? "monthly",
        startup_id: startupId,
        email: u.user?.email,
        name: u.user?.user_metadata?.full_name,
        return_url: returnUrl,
      },
    });
    setPaymentLoading(false);
    if (error || !data?.payment_link) {
      toast.error(await checkoutProblem(error));
      return;
    }
    window.location.href = data.payment_link;
  }


  async function checkInstallation(target?: { url: string; startupId: string }) {
    const checkUrl = (target?.url ?? url).trim();
    if (!checkUrl) return;
    setCheck({ status: "checking", message: "" });
    setCheck(await runInstallCheck(checkUrl, { startupId: target?.startupId ?? startupId, supporter: isSupporter }));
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

      const validated = schema.safeParse({ name, website_url: url, description: desc, category, founder_quote: quote, app_store_url: app.apple, play_store_url: app.google });
      if (!validated.success) {
        setLoading(false);
        setStep(1);
        toast.error(validated.error.issues[0]?.message ?? "Please fill in your startup details.");
        return;
      }
      const parsed = validated.data;
      const payload = { ...parsed, founder_quote: quote.trim() || null, widget_placement: placement, ...(appOnly && app.icon ? { logo_url: app.icon } : {}) };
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

      // Supporter: stamp the paid term onto the listing we just created.
      if (supporterSub) {
        const { data: conf, error: confErr } = await supabase.functions.invoke("create-dodo-checkout", {
          body: { action: "confirm_supporter", subscription_id: supporterSub, startup_id: startupId },
        });
        if (confErr || (!conf?.activated && !conf?.pending)) {
          toast.info("Checkout completed — we're confirming your Supporter membership.", { duration: 8000 });
        }
      }


      const submittedId = resubmitId || startupId;
      const supporterListing = !!supporterSub || isSupporter || appOnly;
      const barFound = supporterListing || barIsLive(check.status);
      const user = userData.user!;
      // Look once more before writing, so both emails say the right next step.
      // Coming back from checkout, an earlier check is no longer on this page.
      void (async () => {
        const found = barFound || barIsLive((await runInstallCheck(parsed.website_url, { startupId: submittedId })).status);
        const bar = { startupId: submittedId, barFound: found, placement };
        supabase.functions.invoke("send-email", { body: { type: "startup-submitted", data: { email: user.email, name: user.user_metadata?.full_name ?? "", startupName: parsed.name, ...bar } } }).catch(() => {});
        supabase.functions.invoke("send-email", { body: { type: "admin-new-application", data: { startupName: parsed.name, startupUrl: parsed.website_url, description: parsed.description, applicantEmail: user.email, ...bar } } }).catch(() => {});
      })();

      clearDraft();
      setPaidNeedsForm(false);
      toast.success("Application submitted!", {
        description: barFound
          ? "We review every application within 24 hours. You'll get an email once you're approved."
          : "One step left: add the bar to your site. Your code is right here.",
        duration: 6000,
      });
      navigate({ to: "/dashboard", search: { startup: submittedId } });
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
        name={continueAfterSignIn ? name : ""} url={url} desc={desc} noBar={plan.base === "supporter"}
      />
      {askWhy && !authed && (
        <WhyLeft
          details={{ startupId, name, url, desc, category, placement }} noBar={plan.base === "supporter"}
          onNoBar={() => { setPlan({ base: "supporter" }); setAskWhy(false); requestAnimationFrame(() => document.querySelector(".cs-dock-go")?.scrollIntoView({ block: "center", behavior: "smooth" })); }}
          onContinue={() => { setAskWhy(false); void confirmPlan(); }} onClose={closeWhy}
        />
      )}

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
                <FormStep title={appOnly ? "Your app" : "Your startup"} done={name.trim().length >= 2 && !!url.trim() && !!category && desc.trim().length >= 10}>
                  {authed === false && (
                    <p className="ap-signin">Already have an account? <button type="button" onClick={openSignIn}>Sign in</button></p>
                  )}
                  <SiteOrApp only={appOnly} onChange={changeKind} />
                  <div className="ap-fields">
                    {appOnly && <StoreFields app={app} name={name} onName={takeFoundName} onChange={setApp} onFound={appFound} />}
                    <Field label="Name" htmlFor="ap-name">
                      <input id="ap-name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder={appOnly ? "Your app name" : "Your startup name"} />
                    </Field>
                    {!appOnly && <Field label="Website" htmlFor="ap-url">
                      <input
                        id="ap-url" required type="url" inputMode="url" autoCapitalize="none" value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        onBlur={() => {
                          const v = url.trim();
                          const link = parseAppLink(v);
                          if (link) { setApp({ ...app, only: true, [link.store]: link.url }); return; }
                          if (v && !v.startsWith("http://") && !v.startsWith("https://")) setUrl("https://" + v);
                        }}
                        placeholder="yourstartup.com"
                      />
                    </Field>}
                    {!appOnly && <StoreFields app={app} name={name} onName={takeFoundName} onChange={setApp} onFound={appFound} />}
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

                <FormStep title={`Choose how ${name.trim() || (appOnly ? "your app" : "your startup")} grows`} sub={appOnly ? "The free plan needs a website for the bar, so an app on its own joins as a Supporter." : "Free is genuinely free. Paid options only add reach."} done>
                  <PlanOptions plan={plan} onChange={setPlan} startupName={name} onFocusPreview={focusSelectedPreview} listing={listing} guest={authed === false} appOnly={appOnly} />
                </FormStep>
                <OrderDock plan={plan} listing={listing} guest={authed === false} />
              </form>
              {authed === false && !isSupporter && !appOnly && (
                <div className="ap-handoff">
                  <EmailSnippetHandoff
                    startupId={startupId} name={name} url={url} desc={desc} category={category} placement={placement}
                    validate={() => {
                      const parsed = schema.safeParse({ name, website_url: url, description: desc, category, founder_quote: quote, app_store_url: app.apple, play_store_url: app.google });
                      return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Fill in your startup details first");
                    }}
                  />
                </div>
              )}
            </div>
            <StageRail>
              <DeviceStage
                name={name} desc={desc} url={url} placement={placement} plan={plan} focus={previewFocus} appOnly={appOnly}
                laptop={<BarPreview name={name} url={url} desc={desc} placement={appOnly ? "top" : placement} noBar={plan.base === "supporter" && !appOnly} app={app} />}
                mobile={<BarPreview mobile name={name} url={url} desc={desc} placement={appOnly ? "top" : placement} noBar={plan.base === "supporter" && !appOnly} app={app} />}
              />
            </StageRail>
          </div>
        </div>
      )}


      {step === 2 && (

        <div className="cs ap">
          <div className="cs-head">
            <div>
              <h1>{appOnly ? "Ready to submit" : isSupporter ? "Connect your analytics" : "Ready to submit"}</h1>
              <p className="ap-sub">
                {appOnly ? "Nothing to install. We review your app within 24 hours, then it goes live." : isSupporter
                  ? "One invisible line. It shows nothing on your site and only unlocks your visitor map, visits and click stats. Skip it or add it later."
                  : "Send it in now and add the bar whenever you're ready. You go live once the bar is on your site and we've approved you."}
              </p>
            </div>
            <StepPills step={2} onDetails={() => setStep(1)} />
          </div>
          <div className="cs-body install-layout">
          {appOnly ? (
            <div className="ap-ready">
              <AppPhone name={name} url={url} logoUrl={app.icon} />
              <div>
                <h2>{name} is ready to meet people</h2>
                <ul>{draftLinks(app).map((l) => <li key={l.store}><StoreMark store={l.store} />{l.store === "apple" ? "iPhone visitors go to the App Store" : "Android visitors go to Google Play"}</li>)}</ul>
              </div>
            </div>
          ) : <div className="install-content min-w-0" role="region" aria-label="Installation steps">

          {isSupporter && (
            <p className="ap-signin">
              <strong className="font-medium text-foreground">If you skip it:</strong> your listing, rotation, profile, badge and network stats all work exactly the same. Only your visitor map and on-site stats stay locked.
            </p>
          )}

          <div className="install-workflow">
          <div className="install-step install-embed">
            <h2>{isSupporter ? "Add the code" : "Add the bar, now or later"}</h2>
            <p>{isSupporter ? "One line, once." : "Not at your desk? Submit first. Your code will be waiting on your dashboard and in your inbox."}</p>
            <InstallOptions startupId={startupId} url={url} placement={placement} supporter={isSupporter} />
          {/* Install checklist card */}
          {!isSupporter && authed !== null && (
            <div className="install-handoff mt-5">
              <EmailSnippetHandoff
                startupId={startupId} name={name} url={url} desc={desc} category={category} placement={placement}
                accountEmail={accountEmail}
                validate={() => {
                  const parsed = schema.safeParse({ name, website_url: url, description: desc, category, founder_quote: quote, app_store_url: app.apple, play_store_url: app.google });
                  return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Fill in your startup details first");
                }}
              />
            </div>
          )}
          </div>
            <div className="min-w-0">

            {/* Verify */}
            <div className="install-step install-verification">
              <InstallCheckPanel url={url} check={check} onCheck={() => void checkInstallation()} title={isSupporter ? "Check your website" : "Already added it?"} optional />
            </div>

            </div>
            {/* Install guide */}
            <div className="install-step install-guide min-w-0">
              <h2>Need a hand?</h2>
              <p>Installation help and common questions.</p>
              <div className="mt-4">
                <InstallHelp placement={placement} />
              </div>
            </div>
          </div>

          <div className="install-card">
            <ApplySignupTracking value={tracking} onChange={setTracking} startupId={startupId} />
          </div>
          </div>}

          {(() => {
            const verified = barIsLive(check.status);
            const busy = loading || paymentLoading || verifyingPayment || savingNews;
            const disabled = busy;
            const send = resubmitId && appOnly ? () => onSubmit() : isSupporter ? handleSupporterPayment : payNow ? (addOns ? handleOrderPayment : handlePayment) : () => onSubmit();
            const submit = async () => {
              // Checkout leaves this page, so give the choice a moment to save. It never blocks submitting.
              if (newsWanted) {
                setSavingNews(true);
                await Promise.race([
                  setMyEmailTopic({ data: { topic: "news", on: true, source: "apply" } }).catch(() => {}),
                  new Promise((done) => window.setTimeout(done, 2500)),
                ]);
                setSavingNews(false);
              }
              await send();
            };
            const label = verifyingPayment ? "Verifying payment…"
              : loading ? "Submitting…"
              : paymentLoading ? "Opening secure checkout…"
              : resubmitId && appOnly ? "Submit again"
              : isSupporter || payNow ? "Pay & submit"
              : "Submit application";
            const footnote = isSupporter
              ? `${supporterPrice(plan.term ?? "monthly")} including tax. Secure checkout by Dodo Payments. Cancel renewal anytime.`
              : payNow ? `Secure checkout by Dodo Payments. ${addOns ? "Boosts start when we approve your listing. " : ""}${listing === "additional" ? `Not live within ${LISTING_REFUND_DAYS} days? Email us for a full refund of the listing fee.` : ""}`
              : verified ? "Your bar is live. We review every startup within 24 hours."
              : "You can submit now. You go live once the code is on your site.";
            // Free and paid listings go live through the bar, so say it before they submit without one.
            const onClick = isSupporter || appOnly || verified ? submit : () => setReminderOpen(true);
            return (
              <div className="install-rail">
                <OrderSummary plan={plan} listing={listing} onContinue={onClick} label={label} disabled={disabled} footnote={footnote}>
                  <div className="install-chip">
                    {url && <StartupFavicon url={url} name={name} logoUrl={app.icon} size={40} className="rounded-[10px]" />}
                    <div><strong>{name}</strong><span>{url.replace(/^https?:\/\//, "")}</span></div>
                    <button type="button" onClick={() => setStep(1)}>Edit</button>
                  </div>
                </OrderSummary>
                {newsOffered && <NewsOptIn checked={newsWanted} onChange={setNewsWanted} />}
                <SubmitReminder
                  open={reminderOpen} onOpenChange={setReminderOpen} name={name} url={url} startupId={startupId} action={label} onFound={setCheck}
                  onConfirm={() => { setReminderOpen(false); void submit(); }}
                />
              </div>
            );
          })()}
          </div>
        </div>

      )}
      </main>
      <div className="mt-12 sm:mt-16"><SiteFooter /></div>
    </div>
  );
}

