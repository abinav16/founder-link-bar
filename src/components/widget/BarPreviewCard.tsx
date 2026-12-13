import { useEffect, useState, type Ref } from "react";
import { ArrowUpRight } from "lucide-react";
import { StartupFavicon } from "@/components/StartupFavicon";

const MAX_TRIES = 4;
const MAX_QUOTE = 66;

function siteHost(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}

/** One sentence is all anyone reads on a hover, so use the founder's first. */
export function shortQuote(text?: string | null) {
  // Founders often type their own quote marks; the card adds them once.
  const quote = (text ?? "").replace(/\s+/g, " ").trim().replace(/^["“”]+|["“”]+$/g, "").trim();
  const first = quote.match(/^.{20,}?[.!?](?=\s)/)?.[0];
  const line = first ?? quote;
  if (line.length <= MAX_QUOTE) return line;
  // Two lines at most, ending on a whole word.
  return `${line.slice(0, MAX_QUOTE).replace(/\s+\S*$/, "").replace(/[\s,;:.–—-]+$/, "")}…`;
}

/** Card that hangs off the bar while a visitor rests the mouse on it. */
export function BarPreviewCard({ startup, href, open, cardRef, onVisit }: {
  startup: { name: string; description: string; website_url: string; logo_url?: string | null; founder_quote?: string | null };
  href: string;
  open: boolean;
  cardRef: Ref<HTMLAnchorElement>;
  onVisit: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [waiting, setWaiting] = useState(false);

  // mShots answers with a small placeholder until it has taken the screenshot.
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => { setWaiting(false); setAttempt((n) => n + 1); }, 2500);
    return () => clearTimeout(timer);
  }, [waiting]);

  const quote = shortQuote(startup.founder_quote);
  const host = siteHost(startup.website_url) || startup.name;
  const loading = !ready && attempt < MAX_TRIES;

  return (
    <a ref={cardRef} className={`sb-preview ${open ? "is-open" : ""}`} href={href} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden={!open} aria-label={`Visit ${startup.name}`} onClick={onVisit}>
      <span className={`sb-preview-shot ${loading ? "is-loading" : ""}`}>
        {/* Until the screenshot arrives: the logo, on a wash of its own colors. */}
        <span className="sb-preview-wash" aria-hidden="true"><StartupFavicon url={startup.website_url} name="" logoUrl={startup.logo_url} size={64} alt="" /></span>
        <StartupFavicon url={startup.website_url} name={startup.name} logoUrl={startup.logo_url} size={52} className="sb-preview-logo" />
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
      </span>
      <span className="sb-preview-foot">
        {quote ? <q>{quote}</q> : <strong>{host}</strong>}
        <span className="sb-preview-go" aria-hidden="true"><ArrowUpRight /></span>
      </span>
    </a>
  );
}
