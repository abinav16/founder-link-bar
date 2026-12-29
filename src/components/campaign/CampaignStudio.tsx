import { useCallback, useEffect, useRef, useState } from "react";
import { ClickPrice, OfferPrice, XmasTag } from "@/components/ClickPrice";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, Check, Loader2, Minus, Monitor, Plus, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { DashboardLayout } from "@/components/DashboardLayout";
import { BoostClicksButton } from "@/components/BoostClicksDialog";
import { StartupFavicon } from "@/components/StartupFavicon";
import { ApplySignIn } from "@/components/apply/ApplySignIn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CropDialog, SPECS, type Slot } from "@/components/campaign/CropDialog";
import { BannerStage, GoldStage, NewsletterStage, type Scene } from "@/components/campaign/CampaignStage";
import { supabase } from "@/integrations/supabase/client";
import { useViewerId } from "@/hooks/use-viewer";
import { clearArt, dropArt, loadArt, saveArt } from "@/lib/banner-art-store";
import { findListedStartup, siteHost } from "@/lib/listed-startup";
import {
  BANNER_MAX_WEEKS, BANNER_WEEK_PRESETS, BANNER_WEEKLY_CENTS,
  bannerTotalCents, fitsBannerSize, isValidWeeks, normalizeDestination,
} from "@/lib/banner-ads";
import { confirmBannerPayment, createBannerCheckout, getMyBannerCampaigns } from "@/lib/banner-ads.functions";
import { CLICK_PACKS, NEWSLETTER_PRICE_PER_FOUNDER_USD, newsletterPriceUsd, perFounderLabel, offerCents, offerUsd, packPriceUsd, perClick, usd as usdAmount } from "@/lib/checkout-plans";

export type Section = "banner" | "gold" | "newsletter" | "campaigns";

const FORMATS: { id: Section; label: string; detail: string }[] = [
  { id: "banner", label: "Banner ad", detail: `${usdAmount(offerUsd(BANNER_WEEKLY_CENTS / 100))} a week` },
  { id: "gold", label: "Gold highlight", detail: `From ${usdAmount(packPriceUsd(CLICK_PACKS[0]))}` },
  { id: "newsletter", label: "Sunday newsletter", detail: "One sponsor" },
  { id: "campaigns", label: "My campaigns", detail: "Status and results" },
];

const DRAFT_KEY = "startupbar:banner-draft";
const usd = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
const weeksLabel = (n: number) => `${n} ${n === 1 ? "week" : "weeks"}`;

/** `undefined` while checking, `null` when signed out. */
type Viewer = string | null | undefined;
type SignInAsk = { title: string; sub: string; art?: string; pay?: boolean };
type AskSignIn = (ask: SignInAsk) => void;

function useMyStartups(viewer: Viewer) {
  return useQuery({
    queryKey: ["my-startups-ads", viewer],
    enabled: Boolean(viewer),
    queryFn: async () => {
      const { data, error } = await supabase.from("startups").select("id, name, status, website_url, logo_url, description").eq("user_id", viewer!).neq("status", "rejected").order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** The approved listing a link belongs to, whoever owns it. Listings are public. */
function useListedStartup(link: string | null) {
  const host = link ? siteHost(link) : "";
  const [settled, setSettled] = useState(host);
  useEffect(() => { const t = window.setTimeout(() => setSettled(host), 400); return () => window.clearTimeout(t); }, [host]);
  const { data } = useQuery({
    queryKey: ["listed-startup", settled],
    enabled: Boolean(settled),
    staleTime: 300_000,
    queryFn: async () => {
      const { data: rows, error } = await supabase.from("startups").select("id, name, website_url, logo_url").eq("status", "approved").ilike("website_url", `%${settled}%`).limit(50);
      if (error) throw error;
      return rows ?? [];
    },
  });
  return link && settled === host ? findListedStartup(link, data ?? []) : null;
}

/** Click-pack checkouts return with ?boost=1; open that tab so the payment gets confirmed. */
function initialFrom(requested?: Section): Section {
  if (requested) return requested;
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).get("boost") === "1" ? "gold" : "banner";
}

export function CampaignStudio({ initialSection, continueToPay = false }: { initialSection?: Section; continueToPay?: boolean }) {
  const [section, setSection] = useState<Section>(() => initialFrom(initialSection));
  const qc = useQueryClient();
  const confirmPayment = useServerFn(confirmBannerPayment);
  const viewer = useViewerId();
  const [ask, setAsk] = useState<SignInAsk | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  // Set when sign-in was the only thing between the visitor and checkout.
  const [payNext, setPayNext] = useState(continueToPay);
  const askSignIn = useCallback<AskSignIn>((a) => { setAsk(a); setAskOpen(true); setPayNext(Boolean(a.pay)); }, []);
  const onPayNext = useCallback(() => setPayNext(false), []);

  useEffect(() => { if (viewer) setAskOpen(false); }, [viewer]);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("continue")) return;
    url.searchParams.delete("continue");
    window.history.replaceState(null, "", url.toString());
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const id = url.searchParams.get("banner");
    if (!id || viewer === undefined) return;
    if (!viewer) { setSection("campaigns"); askSignIn({ title: "Sign in to see your banner", sub: "Use the email you booked it with." }); return; }
    url.searchParams.delete("banner"); url.searchParams.delete("payment_id"); url.searchParams.delete("status");
    window.history.replaceState(null, "", url.toString());
    setSection("campaigns");
    confirmPayment({ data: { campaignId: id } }).then((r) => {
      if (r.status === "in_review" || r.status === "pending") clearDraft();
      if (r.status === "in_review") toast.success("Payment received. We'll review your banner, usually within a day.");
      else if (r.status === "pending") toast("Payment is processing. Your banner goes to review once it clears.");
      else toast.error("We couldn't confirm that payment.");
      qc.invalidateQueries({ queryKey: ["my-banners"] });
    }).catch(() => toast.error("Payment confirmation is delayed. Your campaign will update once it clears."));
  }, [qc, confirmPayment, viewer, askSignIn]);

  return (
    <DashboardLayout fullWidth>
      <div className="cs">
        <header className="cs-head">
          <div>
            <Link to="/advertise" className="cs-back"><ArrowLeft size={15} /> Advertise</Link>
            <h1>{section === "campaigns" ? "My campaigns" : "Create your campaign"}</h1>
          </div>
          <nav className="cs-formats" aria-label="Campaign type">
            {FORMATS.map((f) => (
              <button type="button" key={f.id} onClick={() => setSection(f.id)} aria-pressed={section === f.id}>
                <strong>{f.label}</strong><small>{f.detail}</small>
              </button>
            ))}
          </nav>
        </header>
        <div key={section} className="cs-body">
          {section === "banner" && <BannerSection viewer={viewer} askSignIn={askSignIn} payNext={payNext} onPayNext={onPayNext} />}
          {section === "gold" && <GoldSection viewer={viewer} askSignIn={askSignIn} />}
          {section === "newsletter" && <NewsletterSection viewer={viewer} askSignIn={askSignIn} />}
          {section === "campaigns" && <CampaignsSection viewer={viewer} askSignIn={askSignIn} onCreate={setSection} />}
        </div>
        <p className="cs-help">Questions about a campaign? <a href="mailto:hello@startupbar.co">hello@startupbar.co</a></p>
      </div>
      <ApplySignIn
        open={askOpen} onOpenChange={(open) => { setAskOpen(open); if (!open) setPayNext(false); }}
        next={`/advertise/new?type=${section}${ask?.pay ? "&continue=1" : ""}`}
        name="" url="" desc="" title={ask?.title} sub={ask?.sub} art={ask?.art} trackApply={false}
      />
    </DashboardLayout>
  );
}

// ---------------------------------------------------------------------------
// Banner
// ---------------------------------------------------------------------------

type Draft = { name: string; alt: string; dest: string; desktop: string; mobile: string; weeks: number };
const EMPTY: Draft = { name: "", alt: "", dest: "", desktop: "", mobile: "", weeks: 1 };

function clearDraft() { try { localStorage.removeItem(DRAFT_KEY); sessionStorage.removeItem(DRAFT_KEY); } catch { /* storage blocked */ } void clearArt(); }

/** Keeps the form through a reload, checkout, or an emailed sign-in link that opens a new tab. */
function useDraft() {
  const [draft, setDraft] = useState<Draft>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? sessionStorage.getItem(DRAFT_KEY) ?? "null") as Partial<Draft> | null;
      const text = (v: unknown) => (typeof v === "string" ? v : "");
      if (saved) return { name: text(saved.name), alt: text(saved.alt), dest: text(saved.dest), desktop: text(saved.desktop), mobile: text(saved.mobile), weeks: isValidWeeks(Number(saved.weeks)) ? Number(saved.weeks) : 1 };
    } catch { /* storage blocked or unreadable */ }
    return EMPTY;
  });
  useEffect(() => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* storage blocked */ } }, [draft]);
  return [draft, (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))] as const;
}

function readSize(file: File): Promise<{ w: number; h: number }> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { res({ w: img.naturalWidth, h: img.naturalHeight }); URL.revokeObjectURL(url); };
    img.onerror = () => { rej(new Error("unreadable")); URL.revokeObjectURL(url); };
    img.src = url;
  });
}

type LocalArt = Partial<Record<Slot, { file: File; url: string }>>;

/** Images picked but not uploaded yet, kept in this browser until payment. */
function useLocalArt() {
  const [art, setArt] = useState<LocalArt>({});
  const [ready, setReady] = useState(false);
  const urls = useRef(new Set<string>());
  const toUrl = (file: File) => { const url = URL.createObjectURL(file); urls.current.add(url); return url; };
  useEffect(() => {
    let live = true;
    void Promise.all([loadArt("desktop"), loadArt("mobile")]).then(([desktop, mobile]) => {
      if (!live) return;
      setArt((a) => ({ ...(desktop && { desktop: { file: desktop, url: toUrl(desktop) } }), ...(mobile && { mobile: { file: mobile, url: toUrl(mobile) } }), ...a }));
      setReady(true);
    });
    const made = urls.current;
    return () => { live = false; made.forEach((url) => URL.revokeObjectURL(url)); made.clear(); };
  }, []);
  return {
    art, ready,
    keep: (slot: Slot, file: File) => { setArt((a) => ({ ...a, [slot]: { file, url: toUrl(file) } })); void saveArt(slot, file); },
    forget: (slot: Slot) => { setArt((a) => ({ ...a, [slot]: undefined })); void dropArt(slot); },
  };
}

async function uploadBanner(file: File): Promise<string> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("signed out");
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${u.user.id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("ad-banners").upload(path, file, { contentType: file.type });
  if (error) throw error;
  return supabase.storage.from("ad-banners").getPublicUrl(path).data.publicUrl;
}

/** "get-acme.com/launch" -> "Get Acme", a starting point the advertiser can change. */
function nameFromLink(link: string): string {
  const host = new URL(link).hostname.replace(/^www\./, "");
  return host.split(".")[0].split("-").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
}

function StepHead({ done, title, children }: { done: boolean; title: string; children: React.ReactNode }) {
  return <div className="cs-step-head"><span className={done ? "cs-tick is-done" : "cs-tick"}>{done && <Check size={14} strokeWidth={3} />}</span><div><h2>{title}</h2><p>{children}</p></div></div>;
}

function ArtSlot({ slot, value, busy, onFiles, onAdjust }: { slot: Slot; value: string; busy: boolean; onFiles: (files: File[], slot: Slot) => void; onAdjust?: () => void }) {
  const label = slot === "desktop" ? "Wide banner" : "Phone banner";
  return (
    <div className="cs-art-wrap">
      <label className={`cs-art cs-art-${slot}${value ? " has-art" : ""}`}>
        {value && <img src={value} alt="" />}
        {(!value || busy) && <span className="cs-art-copy">
          {busy ? <Loader2 className="animate-spin" /> : slot === "desktop" ? <Monitor /> : <Smartphone />}
          <span><strong>{busy ? "Uploading…" : label}</strong><small>{slot === "desktop" ? "Any image. You can crop it here." : "Any image, cropped here"}</small></span>
        </span>}
        <input id={`cs-${slot}`} type="file" multiple accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label={`${value ? "Replace" : "Add"} ${label.toLowerCase()}`}
          onChange={(e) => { onFiles(Array.from(e.target.files ?? []), slot); e.target.value = ""; }} />
      </label>
      {value && !busy && (
        <div className="cs-art-bar">
          <span>{label}</span>
          {onAdjust && <button type="button" onClick={onAdjust} aria-label={`Adjust ${label.toLowerCase()}`}>Adjust</button>}
          <button type="button" onClick={() => document.getElementById(`cs-${slot}`)?.click()} aria-label={`Replace ${label.toLowerCase()}`}>Replace</button>
        </div>
      )}
    </div>
  );
}

type CropJob = { file: File; slot: Slot; followUp: boolean };

function BannerSection({ viewer, askSignIn, payNext, onPayNext }: { viewer: Viewer; askSignIn: AskSignIn; payNext: boolean; onPayNext: () => void }) {
  const [draft, update] = useDraft();
  const { name, alt, dest, weeks } = draft;
  const { art, ready: artReady, keep, forget } = useLocalArt();
  // An uploaded image belongs to the account that uploaded it.
  const uploaded = (url: string) => (viewer && !url.includes(`/${viewer}/`) ? "" : url);
  const desktop = art.desktop?.url ?? uploaded(draft.desktop);
  const mobile = art.mobile?.url ?? uploaded(draft.mobile);
  const { data: mine = [] } = useMyStartups(viewer);
  const checkout = useServerFn(createBannerCheckout);
  const [scene, setScene] = useState<Scene>("network");
  const [artErrors, setArtErrors] = useState<string[]>([]);
  const [jobs, setJobs] = useState<CropJob[]>([]);
  const [sources, setSources] = useState<Partial<Record<Slot, File>>>({});
  const [linkTouched, setLinkTouched] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [paying, setPaying] = useState(false);

  const link = normalizeDestination(`https://${dest}`);
  const chosen = link ? findListedStartup(link, mine) : null;
  const listed = useListedStartup(link);
  // Names we filled in ourselves can be replaced; names people typed can't.
  const ourName = !name || (link !== null && name === nameFromLink(link).slice(0, 60)) || mine.some((s) => s.name.slice(0, 60) === name);
  const linkError = linkTouched && dest !== "" && !link;
  const todo = [
    { id: "cs-dest", ok: Boolean(link), label: "Add your link" },
    { id: "cs-name", ok: Boolean(name.trim()), label: "Add your company name" },
    { id: "cs-desktop", ok: Boolean(desktop), label: "Add your wide banner" },
    { id: "cs-mobile", ok: Boolean(mobile), label: "Add your phone banner" },
  ];
  const next = todo.find((t) => !t.ok);
  const doneCount = todo.filter((t) => t.ok).length;
  const leaveLink = () => {
    setLinkTouched(true);
    if (link && ourName) update({ name: (chosen?.name ?? nameFromLink(link)).slice(0, 60) });
  };
  const choose = (s: (typeof mine)[number] | null) => {
    setLinkTouched(false);
    update(s ? { dest: s.website_url.replace(/^\s*(https?:\/\/)+/i, "").trim(), name: s.name.slice(0, 60) } : { dest: "", name: "" });
    if (!s) document.getElementById("cs-dest")?.focus();
  };
  // Signed in after typing the link of their own listing: use its real name.
  useEffect(() => {
    if (chosen && ourName && name !== chosen.name.slice(0, 60)) update({ name: chosen.name.slice(0, 60) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen?.id]);

  const store = (slot: Slot, file: File, focusScene: boolean) => {
    keep(slot, file);
    if (focusScene) setScene((s) => (slot === "mobile" ? "phone" : s === "phone" ? "network" : s));
  };

  // Images already in the right shape go straight in. Anything else opens the cropper.
  const addFiles = async (files: File[], picked?: Slot) => {
    const errors: string[] = [];
    const images: { file: File; w: number; h: number }[] = [];
    for (const file of files) {
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { errors.push(`${file.name} isn't a PNG, JPG or WebP image.`); continue; }
      if (file.size > 30 * 1024 * 1024) { errors.push(`${file.name} is over 30 MB. Use a smaller version.`); continue; }
      try { images.push({ file, ...(await readSize(file)) }); } catch { errors.push(`${file.name} couldn't be opened. Try exporting it again.`); }
    }
    setArtErrors(errors);
    if (!images.length) return;

    const filled = { desktop: Boolean(desktop), mobile: Boolean(mobile) };
    const fits = (i: (typeof images)[number], slot: Slot) => i.file.size <= 5 * 1024 * 1024 && fitsBannerSize(i.w, i.h, SPECS[slot]);
    const taken = new Set<Slot>();
    const ready: CropJob[] = [];
    const crop: CropJob[] = [];
    const single = images.length === 1;
    // Widest first, so two odd-sized images land in the slots they suit best.
    for (const image of [...images].sort((x, y) => y.w / y.h - x.w / x.h)) {
      const exact = (["desktop", "mobile"] as const).find((s) => !taken.has(s) && fits(image, s) && (!single || !picked || s === picked || !filled[s]));
      const open = single && picked ? picked : (["desktop", "mobile"] as const).find((s) => !taken.has(s) && (!filled[s] || !single)) ?? (image.w / image.h >= 3.5 ? "desktop" : "mobile");
      const slot = exact ?? open;
      if (taken.has(slot)) { setArtErrors((e) => [...e, `${image.file.name} wasn't used. There's room for one wide and one phone banner.`]); continue; }
      taken.add(slot);
      (exact ? ready : crop).push({ file: image.file, slot, followUp: false });
    }
    setSources((s) => ({ ...s, ...Object.fromEntries([...ready, ...crop].map((j) => [j.slot, j.file])) }));
    setJobs(crop);
    ready.forEach((j) => store(j.slot, j.file, single));
  };

  const job = jobs[0];
  const finishCrop = (cropped: File) => {
    if (!job) return;
    const other: Slot = job.slot === "desktop" ? "mobile" : "desktop";
    const rest = jobs.slice(1);
    // One image is enough for both: offer it for the empty slot next.
    const reuse = !rest.length && !job.followUp && !(other === "desktop" ? desktop : mobile);
    if (reuse) setSources((s) => ({ ...s, [other]: job.file }));
    setJobs(reuse ? [{ file: job.file, slot: other, followUp: true }] : rest);
    store(job.slot, cropped, !reuse && !rest.length && !job.followUp);
  };

  const goTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    (el.closest(".cs-art") ?? el).scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    el.focus({ preventScroll: true });
  };

  const pay = async () => {
    if (next) { goTo(next.id); return; }
    if (!link || viewer === undefined) return;
    if (!viewer) { askSignIn({ title: "Your banner is ready", sub: "Sign in so we can tell you when it's approved. Checkout is next.", art: desktop, pay: true }); return; }
    setPaying(true);
    setArtErrors([]);
    const urls = { desktop, mobile };
    for (const slot of ["desktop", "mobile"] as const) {
      const waiting = art[slot];
      if (!waiting) continue;
      try {
        urls[slot] = await uploadBanner(waiting.file);
        update({ [slot]: urls[slot] });
        forget(slot);
      } catch {
        setArtErrors([`Your ${slot === "desktop" ? "wide" : "phone"} banner didn't upload. Check your connection and try again.`]);
        goTo(`cs-${slot}`);
        setPaying(false);
        return;
      }
    }
    try {
      const ret = new URL(window.location.href); ret.search = "";
      const r = await checkout({ data: { advertiserName: name, headline: alt, destinationUrl: link, desktopImageUrl: urls.desktop, mobileImageUrl: urls.mobile, weeks, returnUrl: ret.toString() } });
      if (r.ok) { window.location.href = r.paymentLink; return; }
      toast.error(r.reason);
    } catch { toast.error("Couldn't open checkout. Please try again."); }
    setPaying(false);
  };

  // Signed in on the way to checkout: carry on from there.
  useEffect(() => {
    if (!payNext || !viewer || !artReady) return;
    onPayNext();
    // The emailed link signs in every open tab; only the one in front goes on.
    if (document.visibilityState === "visible") void pay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payNext, viewer, artReady]);

  const setWeeks = (n: number) => update({ weeks: Math.min(BANNER_MAX_WEEKS, Math.max(1, Math.round(n) || 1)) });

  return (
    <div className="cs-work cs-work-banner">
      <div className="cs-form">
        <section className="cs-step">
          <StepHead done={Boolean(link && name.trim())} title="Your link">Where people land when they click.</StepHead>
          {mine.length > 0 && (
            <div className="cs-mine" role="group" aria-label="Choose what to advertise">
              {mine.map((s) => <button type="button" key={s.id} onClick={() => choose(s)} aria-pressed={chosen?.id === s.id}><StartupFavicon url={s.website_url} name={s.name} logoUrl={s.logo_url} size={24} className="cs-row-logo" />{s.name}</button>)}
              <button type="button" onClick={() => choose(null)} aria-pressed={Boolean(dest) && !chosen}><Plus size={16} />Something else</button>
            </div>
          )}
          <div className="cs-fields">
            <div>
              <label htmlFor="cs-dest">Website</label>
              <div className={`cs-link${linkError ? " is-wrong" : ""}`}>
                <span aria-hidden="true">https://</span>
                <Input id="cs-dest" value={dest} inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} placeholder="yourcompany.com"
                  aria-invalid={linkError} aria-describedby="cs-dest-note"
                  onChange={(e) => update({ dest: e.target.value.replace(/^\s*(https?:\/\/)+/i, "").trim() })} onBlur={leaveLink} />
              </div>
              <p id="cs-dest-note" className={linkError ? "cs-note cs-wrong" : "cs-note"}>{linkError ? "That doesn't look like a full address. Try yourcompany.com." : "UTM tags are fine to include."}</p>
            </div>
            <div>
              <label htmlFor="cs-name">Company name</label>
              <Input id="cs-name" maxLength={60} value={name} onChange={(e) => update({ name: e.target.value })} placeholder="Your company" autoComplete="organization" />
            </div>
          </div>
          {listed && !chosen && viewer !== undefined && (
            <div className="cs-listed" role="status">
              <StartupFavicon url={listed.website_url ?? ""} name={listed.name} logoUrl={listed.logo_url} size={36} className="cs-row-logo" />
              <p><strong>{listed.name} is already on StartupBar</strong><span>{viewer ? "It's listed under another account. You can still advertise it here." : "If it's yours, sign in to use your listing. If not, just carry on."}</span></p>
              {!viewer && <button type="button" onClick={() => askSignIn({ title: `Is ${listed.name} yours?`, sub: "Sign in with the email you listed it with, and we'll fill in the details." })}>It's mine</button>}
            </div>
          )}
        </section>

        <section className="cs-step">
          <StepHead done={Boolean(desktop && mobile)} title="Your artwork">Add any image and crop it to fit. One image can make both.</StepHead>
          <div className={`cs-arts${dragging ? " is-dragging" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false); }}
            onDrop={(e) => { e.preventDefault(); setDragging(false); void addFiles(Array.from(e.dataTransfer.files)); }}>
            <ArtSlot slot="desktop" value={desktop} busy={paying && Boolean(art.desktop)} onFiles={addFiles} onAdjust={sources.desktop && (() => setJobs([{ file: sources.desktop!, slot: "desktop", followUp: false }]))} />
            <div className="cs-arts-row">
              <ArtSlot slot="mobile" value={mobile} busy={paying && Boolean(art.mobile)} onFiles={addFiles} onAdjust={sources.mobile && (() => setJobs([{ file: sources.mobile!, slot: "mobile", followUp: false }]))} />
              <div className="cs-alt">
                <label htmlFor="cs-alt">Image description <span>Optional</span></label>
                <textarea id="cs-alt" maxLength={120} rows={3} value={alt} onChange={(e) => update({ alt: e.target.value.replace(/\n/g, " ") })} placeholder="What your banner says, for people using screen readers" />
              </div>
            </div>
          </div>
          <div role="alert">{artErrors.map((e) => <p key={e} className="cs-note cs-wrong">{e}</p>)}</div>
          <p className="cs-note">PNG, JPG or WebP. Wide is {SPECS.desktop.width} × {SPECS.desktop.height}, phone is {SPECS.mobile.width} × {SPECS.mobile.height}; larger images look sharper.</p>
          {job && <CropDialog key={`${job.slot}-${job.file.name}-${job.file.lastModified}`} file={job.file} slot={job.slot} followUp={job.followUp} onSave={finishCrop} onClose={() => setJobs((j) => j.slice(1))} />}
        </section>

        <section className="cs-step">
          <StepHead done title="How long it runs">Your time starts when we approve the banner, not when you pay.</StepHead>
          <XmasTag className="cs-xmas" />
          <div className="cs-weeks">
            <div className="cs-stepper">
              <button type="button" onClick={() => setWeeks(weeks - 1)} disabled={weeks <= 1} aria-label="One week less"><Minus size={18} /></button>
              <output aria-live="polite"><strong>{weeks}</strong> {weeks === 1 ? "week" : "weeks"}</output>
              <button type="button" onClick={() => setWeeks(weeks + 1)} disabled={weeks >= BANNER_MAX_WEEKS} aria-label="One week more"><Plus size={18} /></button>
            </div>
            <div className="cs-presets">{BANNER_WEEK_PRESETS.map((p) => <button type="button" key={p} onClick={() => setWeeks(p)} aria-pressed={weeks === p}><strong>{weeksLabel(p)}</strong><small><OfferPrice full={bannerTotalCents(p) / 100} /></small></button>)}</div>
          </div>
          <p className="cs-note">Your banner shares its spots with other live ads in random rotation. You'll see real views and clicks; neither is guaranteed.</p>
        </section>

        <div className="cs-dock" role="region" aria-label="Order summary">
          <div className="cs-dock-price"><strong>{usd(offerCents(bannerTotalCents(weeks)))}</strong><span>{weeksLabel(weeks)}<small>Paid once, plus any tax</small></span></div>
          <div className="cs-dock-progress" aria-label={`${doneCount} of ${todo.length} details added`} role="img">{todo.map((t) => <i key={t.id} className={t.ok ? "is-done" : ""} />)}</div>
          <button type="button" className="cs-dock-go" onClick={pay} disabled={paying}>
            {paying ? <><Loader2 className="animate-spin" />Opening checkout…</> : next ? <>{next.label}<ArrowRight /></> : <>Continue to payment<ArrowRight /></>}
          </button>
        </div>
      </div>

      <BannerStage banner={{ name: name.trim(), alt, destination: link ?? "", desktop, mobile }} scene={scene} onScene={setScene} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Gold highlight and newsletter: both need a listed startup
// ---------------------------------------------------------------------------

function NeedsListing({ what, viewer, askSignIn }: { what: string; viewer: Viewer; askSignIn: AskSignIn }) {
  if (!viewer) return (
    <div className="cs-panel">
      <strong>Is your startup already listed?</strong>
      <p>{what} promotes a startup that's on StartupBar. Sign in to choose yours, or list it first. Your first listing is free.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="h-11 rounded-full px-5" onClick={() => askSignIn({ title: "Choose your startup", sub: "Sign in with the email you listed it with." })}>Choose my startup</Button>
        <Button asChild variant="outline" className="h-11 rounded-full px-5"><Link to="/apply">List my startup <ArrowRight /></Link></Button>
      </div>
    </div>
  );
  return (
    <div className="cs-panel">
      <strong>List your startup first</strong>
      <p>{what} promotes a startup that's already on StartupBar. Your first listing is free.</p>
      <Button asChild className="h-11 rounded-full px-5"><Link to="/apply">List my startup <ArrowRight /></Link></Button>
    </div>
  );
}

function GoldSection({ viewer, askSignIn }: { viewer: Viewer; askSignIn: AskSignIn }) {
  const { data = [], isLoading } = useMyStartups(viewer);
  const approved = data.filter((s) => s.status === "approved");
  return (
    <div className="cs-work">
      <div className="cs-form">
        <section className="cs-step cs-intro"><h2>Stand out in gold</h2><p>Your listing turns gold on the Network and Leaderboard, and gets priority in the bar across member sites, until every click you bought arrives.</p></section>
        <section className="cs-step">
          <h3>Click packs</h3>
          <ul className="cs-packs">{CLICK_PACKS.map((p) => <li key={p.clicks}><strong>{p.clicks.toLocaleString()} clicks</strong><span>${perClick(p).toFixed(2)} each</span><em><ClickPrice pack={p} /></em></li>)}</ul>
          <p className="cs-note">Paid once. Bots are filtered out, so only real clicks count.</p>
        </section>
        <section className="cs-step">
          <h3>Choose a startup</h3>
          {isLoading || viewer === undefined ? <Loader2 className="h-5 w-5 animate-spin" /> : approved.length === 0 ? <NeedsListing what="The gold highlight" viewer={viewer} askSignIn={askSignIn} /> : (
            <ul className="cs-startups">{approved.map((s) => <li key={s.id}><StartupFavicon url={s.website_url} name={s.name} logoUrl={s.logo_url} size={36} className="cs-row-logo" /><strong>{s.name}</strong><BoostClicksButton startupId={s.id} startupName={s.name} /></li>)}</ul>
          )}
        </section>
      </div>
      <GoldStage startup={approved[0]} />
    </div>
  );
}

function NewsletterSection({ viewer, askSignIn }: { viewer: Viewer; askSignIn: AskSignIn }) {
  const { data = [], isLoading } = useMyStartups(viewer);
  const { data: founders } = useQuery({
    queryKey: ["newsletter-audience"],
    queryFn: async () => { const { data: n, error } = await supabase.rpc("public_newsletter_audience"); if (error) throw error; return Number(n); },
    staleTime: 60_000,
  });
  return (
    <div className="cs-work">
      <div className="cs-form">
        <section className="cs-step cs-intro"><h2>Sponsor one Sunday</h2><p>Be the only sponsor in our weekly email to every founder on the list.</p></section>
        <section className="cs-step">
          <h3>What it costs</h3>
          <ul className="cs-packs">
            <li><strong>Per founder</strong><span>on the mailing list</span><em>{perFounderLabel()}</em></li>
            {founders ? <li><strong>One Sunday today</strong><span>{founders.toLocaleString()} founders</span><em><OfferPrice full={newsletterPriceUsd(founders)} /></em></li> : null}
          </ul>
          <p className="cs-note">The final price uses the list size at checkout. Opens and clicks aren't guaranteed.</p>
        </section>
        <section className="cs-step">
          <h3>Book it</h3>
          {isLoading || viewer === undefined ? <Loader2 className="h-5 w-5 animate-spin" /> : data.length === 0 ? <NeedsListing what="The newsletter spot" viewer={viewer} askSignIn={askSignIn} /> : (
            <div className="cs-panel">
              <p>Newsletter spots are booked together with a listing. Supporters who pay yearly get one free from their dashboard.</p>
              <div className="flex flex-wrap gap-2">
                <Button asChild className="h-11 rounded-full px-5"><Link to="/apply">Book with a new listing <ArrowRight /></Link></Button>
                <Button asChild variant="outline" className="h-11 rounded-full px-5"><Link to="/dashboard">Open dashboard</Link></Button>
              </div>
            </div>
          )}
        </section>
      </div>
      <NewsletterStage startup={data[0]} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// My campaigns
// ---------------------------------------------------------------------------

const STATUS: Record<string, string> = { pending_payment: "Awaiting payment", in_review: "In review", running: "Running", paused: "Paused", rejected: "Not approved", finished: "Finished" };
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const BOOKING: Record<string, string> = { pending: "Awaiting payment", pending_payment: "Awaiting payment", paid: "Booked", booked: "Booked", scheduled: "Booked", sent: "Sent", cancelled: "Cancelled", refunded: "Refunded" };
const statusLabel = (map: Record<string, string>, s: string) => map[s] ?? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");

/** Click packs and newsletter spots, read with the member's own access. */
async function getMyPlacements() {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return { clicks: [], newsletters: [] };
  const [c, n] = await Promise.all([
    supabase.from("click_boosts").select("id, startup_id, status, clicks_purchased, clicks_delivered, price_cents, created_at").eq("user_id", u.user.id).order("created_at", { ascending: false }),
    supabase.from("newsletter_sponsorships").select("id, startup_id, status, send_date, recipients, price_cents").eq("user_id", u.user.id).order("created_at", { ascending: false }),
  ]);
  if (c.error || n.error) throw c.error ?? n.error;
  return { clicks: c.data ?? [], newsletters: n.data ?? [] };
}

function Group({ title, action, onAction, query, count, empty, children }: {
  title: string; action: string; onAction: () => void; query: { isLoading: boolean; isError: boolean; refetch: () => unknown }; count: number; empty: string; children: React.ReactNode;
}) {
  return (
    <section className="cs-group">
      <header><h2>{title}</h2><button type="button" className="cs-new" onClick={onAction}><Plus />{action}</button></header>
      {query.isLoading ? <div className="cs-group-empty"><Loader2 className="h-5 w-5 animate-spin" aria-label="Loading" /></div>
        : query.isError ? <div className="cs-group-empty" role="alert">This didn't load.<button type="button" onClick={() => void query.refetch()}>Try again</button></div>
        : count === 0 ? <p className="cs-group-empty">{empty}</p>
        : <ul className="cs-campaigns">{children}</ul>}
    </section>
  );
}

function CampaignsSection({ viewer, askSignIn, onCreate }: { viewer: Viewer; askSignIn: AskSignIn; onCreate: (section: Section) => void }) {
  if (viewer === undefined) return <div className="cs-group-empty"><Loader2 className="h-5 w-5 animate-spin" aria-label="Loading" /></div>;
  if (!viewer) return (
    <div className="cs-panel">
      <strong>See how your ads are doing</strong>
      <p>Sign in to check review status, views and clicks for everything you've booked.</p>
      <Button type="button" className="h-11 rounded-full px-5" onClick={() => askSignIn({ title: "See your campaigns", sub: "Sign in with the email you booked with." })}>Sign in</Button>
    </div>
  );
  return <MyCampaigns viewer={viewer} onCreate={onCreate} />;
}

function MyCampaigns({ viewer, onCreate }: { viewer: string; onCreate: (section: Section) => void }) {
  const banners = useQuery({ queryKey: ["my-banners", viewer], queryFn: () => getMyBannerCampaigns() });
  const placements = useQuery({ queryKey: ["my-placements", viewer], queryFn: getMyPlacements });
  const { data: startups = [] } = useMyStartups(viewer);
  const clicks = placements.data?.clicks ?? [];
  const newsletters = placements.data?.newsletters ?? [];
  const who = (id: string, detail: string) => {
    const s = startups.find((x) => x.id === id);
    return <div className="cs-campaign-who">{s && <StartupFavicon url={s.website_url} name={s.name} logoUrl={s.logo_url} size={40} className="cs-row-logo" />}<div><strong>{s?.name ?? "Your startup"}</strong><small>{detail}</small></div></div>;
  };
  return (
    <>
      <Group title="Banner ads" action="New banner" onAction={() => onCreate("banner")} query={banners} count={banners.data?.length ?? 0} empty="No banners yet. Once you book one, its review status, views and clicks show up here.">
        {(banners.data ?? []).map((c) => {
          const start = c.starts_at ? Date.parse(c.starts_at) : 0;
          const end = c.expires_at ? Date.parse(c.expires_at) : 0;
          const pct = start && end > start ? Math.min(100, Math.max(0, ((Date.now() - start) / (end - start)) * 100)) : 0;
          return (
            <li key={c.id}>
              <img src={c.desktop_image_url} alt="" />
              <div className="cs-campaign-body">
                <div className="cs-campaign-head"><div><strong>{c.advertiser_name}</strong><small>{weeksLabel(c.weeks)}, {usd(c.budget_cents)}</small></div><span className="cs-status" data-live={c.status === "running"}>{STATUS[c.status] ?? c.status}</span></div>
                <dl><div><dt>Views</dt><dd>{c.impressions.toLocaleString()}</dd></div><div><dt>Clicks</dt><dd>{c.clicks.toLocaleString()}</dd></div><div><dt>Click rate</dt><dd>{c.impressions ? `${((c.clicks / c.impressions) * 100).toFixed(1)}%` : "0%"}</dd></div></dl>
                {start && end ? <div className="cs-run"><i><b style={{ width: `${pct}%` }} /></i><span>{day(c.starts_at!)}</span><span>{day(c.expires_at!)}</span></div>
                  : <p className="cs-note">{c.status === "rejected" ? (c.rejection_reason ? `Reason: ${c.rejection_reason}` : "Email us and we'll help you fix it.") : "Your time starts once the banner is paid and approved."}</p>}
                {c.status === "rejected" && start && c.rejection_reason ? <p className="cs-note">Reason: {c.rejection_reason}</p> : null}
              </div>
            </li>
          );
        })}
      </Group>

      <Group title="Gold highlight" action="Get clicks" onAction={() => onCreate("gold")} query={placements} count={clicks.length} empty="No click packs yet. Once you buy one, you can follow every click as it arrives here.">
        {clicks.map((b) => {
          const finished = b.clicks_delivered >= b.clicks_purchased;
          const live = !finished && ["paid", "active"].includes(b.status);
          return (
            <li key={b.id}><div className="cs-campaign-body">
              <div className="cs-campaign-head">{who(b.startup_id, `Bought ${day(b.created_at)}, ${usd(b.price_cents)}`)}<span className="cs-status" data-live={live}>{finished ? "Finished" : live ? "Running" : statusLabel(STATUS, b.status)}</span></div>
              <dl><div><dt>Bought</dt><dd>{b.clicks_purchased.toLocaleString()}</dd></div><div><dt>Delivered</dt><dd>{b.clicks_delivered.toLocaleString()}</dd></div><div><dt>Still to come</dt><dd>{Math.max(0, b.clicks_purchased - b.clicks_delivered).toLocaleString()}</dd></div></dl>
              <div className="cs-run"><i><b style={{ width: `${Math.min(100, (b.clicks_delivered / Math.max(1, b.clicks_purchased)) * 100)}%` }} /></i></div>
            </div></li>
          );
        })}
      </Group>

      <Group title="Sunday newsletter" action="Book a Sunday" onAction={() => onCreate("newsletter")} query={placements} count={newsletters.length} empty="No newsletter spots yet. Once you book one, its send date and audience show up here.">
        {newsletters.map((n) => (
          <li key={n.id}><div className="cs-campaign-body">
            <div className="cs-campaign-head">{who(n.startup_id, n.price_cents ? usd(n.price_cents) : "Included with Supporter")}<span className="cs-status" data-live={["paid", "booked", "scheduled"].includes(n.status)}>{statusLabel(BOOKING, n.status)}</span></div>
            <dl><div><dt>Send date</dt><dd>{n.send_date ? new Date(`${n.send_date.slice(0, 10)}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "Not set"}</dd></div><div><dt>Founders</dt><dd>{n.recipients.toLocaleString()}</dd></div></dl>
          </div></li>
        ))}
      </Group>
    </>
  );
}
