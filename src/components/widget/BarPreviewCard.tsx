import { useEffect, useState, type Ref } from "react";
import { ArrowUpRight } from "lucide-react";
import { StartupFavicon } from "@/components/StartupFavicon";
import { AppPhone, StoreMark } from "@/components/AppBits";
import { STORE_NAME, isAppOnly, type Store } from "@/lib/app-links";

const MAX_TRIES = 4;

function siteHost(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}

/** Founders often type their own quote marks; the card adds them once. */
export function cleanQuote(text?: string | null) {
  return (text ?? "").replace(/\s+/g, " ").trim().replace(/^["“”]+|["“”]+$/g, "").trim();
}

/** Card that hangs off the bar while a visitor rests the mouse on it. */
export function BarPreviewCard({ startup, href, open, cardRef, onVisit }: {
  startup: { name: string; description: string; website_url: string; logo_url?: string | null; founder_quote?: string | null; founder_name?: string | null; founder_avatar_url?: string | null; stores?: Store[] };
  href: string;
  open: boolean;
  cardRef: Ref<HTMLAnchorElement>;
  onVisit: () => void;
}) {
  // With a website, the card shows the website and marks the stores. An app
  // without one has no page to photograph, so the card shows it on a phone.
  const stores = startup.stores ?? [];
  const appOnly = isAppOnly(startup.website_url);
  const [attempt, setAttempt] = useState(appOnly ? MAX_TRIES : 0);
  const [ready, setReady] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [noPhoto, setNoPhoto] = useState(false);

  // mShots answers with a small placeholder until it has taken the screenshot.
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => { setWaiting(false); setAttempt((n) => n + 1); }, 2500);
    return () => clearTimeout(timer);
  }, [waiting]);

  const quote = cleanQuote(startup.founder_quote);
  // The founder signs their own words; without any, the startup speaks for itself.
  const founder = quote ? startup.founder_name?.trim() : "";
  const host = appOnly ? stores.map((s) => STORE_NAME[s]).join(" and ") : siteHost(startup.website_url);
  const loading = !ready && attempt < MAX_TRIES;

  return (
    <a ref={cardRef} className={`sb-preview ${open ? "is-open" : ""}`} href={href} target="_blank" rel="noopener noreferrer nofollow sponsored" tabIndex={-1} aria-hidden={!open} aria-label={appOnly ? `Get the ${startup.name} app` : `Visit ${startup.name}`} onClick={onVisit}>
      <span className={`sb-preview-shot ${loading ? "is-loading" : ""}`}>
        {/* Until the screenshot arrives: the logo, on a wash of its own colors. */}
        {appOnly ? <AppPhone name={startup.name} url={startup.website_url} logoUrl={startup.logo_url} /> : <><span className="sb-preview-wash" aria-hidden="true"><StartupFavicon url={startup.website_url} name="" logoUrl={startup.logo_url} size={64} alt="" /></span>
        <StartupFavicon url={startup.website_url} name={startup.name} logoUrl={startup.logo_url} size={52} className="sb-preview-logo" /></>}
        {attempt < MAX_TRIES && (
          <img
            src={`https://s.wordpress.com/mshots/v1/${encodeURIComponent(startup.website_url)}?w=640&h=400&t=${attempt}`}
            alt=""
            className="sb-preview-site"
            referrerPolicy="no-referrer"
            data-ready={ready}
            onLoad={(e) => { if (e.currentTarget.naturalWidth >= 600) setReady(true); else setWaiting(true); }}
            onError={() => setAttempt(MAX_TRIES)}
          />
        )}
        {stores.length > 0 && !appOnly && <span className="sb-preview-stores">{stores.map((s) => <StoreMark key={s} store={s} />)}Also an app</span>}
      </span>
      {quote ? <q className="sb-preview-quote">{quote}</q> : startup.description && <span className="sb-preview-quote">{startup.description}</span>}
      <span className="sb-preview-foot">
        {founder ? (
          <span className="sb-preview-face" aria-hidden="true">
            {startup.founder_avatar_url && !noPhoto
              ? <img src={startup.founder_avatar_url} alt="" referrerPolicy="no-referrer" onError={() => setNoPhoto(true)} />
              : founder.charAt(0).toUpperCase()}
          </span>
        ) : (
          <StartupFavicon url={startup.website_url} name={startup.name} logoUrl={startup.logo_url} size={36} alt="" className="sb-preview-mark" />
        )}
        <span className="sb-preview-who">
          <strong>{founder || startup.name}</strong>
          <span>{!founder ? host : founder.toLowerCase() === startup.name.trim().toLowerCase() ? "Founder" : `Founder of ${startup.name}`}</span>
        </span>
        <span className="sb-preview-go" aria-hidden="true"><ArrowUpRight /></span>
      </span>
    </a>
  );
}
