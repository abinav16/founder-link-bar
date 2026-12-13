import { useEffect, useState, type Ref } from "react";
import { StartupFavicon } from "@/components/StartupFavicon";

const MAX_TRIES = 4;

function siteHost(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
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

  // Founders often type their own quote marks; the card adds them once.
  const quote = startup.founder_quote?.replace(/\s+/g, " ").trim().replace(/^["“”]+|["“”]+$/g, "").trim();

  return (
    <a ref={cardRef} className={`sb-preview ${open ? "is-open" : ""}`} href={href} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden={!open} onClick={onVisit}>
      <span className="sb-preview-shot">
        <StartupFavicon url={startup.website_url} name={startup.name} logoUrl={startup.logo_url} size={36} className="rounded-lg" />
        {attempt < MAX_TRIES && (
          <img
            src={`https://s.wordpress.com/mshots/v1/${encodeURIComponent(startup.website_url)}?w=640&h=400&t=${attempt}`}
            alt=""
            referrerPolicy="no-referrer"
            style={{ opacity: ready ? 1 : 0 }}
            onLoad={(e) => { if (e.currentTarget.naturalWidth >= 600) setReady(true); else setWaiting(true); }}
            onError={() => setAttempt(MAX_TRIES)}
          />
        )}
      </span>
      <span className="sb-preview-text">
        <strong>{startup.name}</strong>
        <span>{startup.description}</span>
        {quote && <q>{quote}</q>}
        <em>Visit {siteHost(startup.website_url) || "site"}<span className="sb-visit-arrow">→</span></em>
      </span>
    </a>
  );
}
