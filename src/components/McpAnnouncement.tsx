import { useEffect, useRef, useState } from "react";
import type React from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clickOfferActive, XMAS_OFFER } from "@/lib/checkout-plans";
import claudeIcon from "@/assets/claude-ai-icon.png.asset.json";

export const CLAUDE_CONNECTOR_URL = "https://claude.ai/directory/connectors/startupbar";

/** Claude's icon is served by the live host only, so leave it out wherever it cannot load. */
export function ClaudeIcon({ size, className }: { size: number; className?: string }) {
  const ref = useRef<HTMLImageElement>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => { if (ref.current?.complete && !ref.current.naturalWidth) setMissing(true); }, []);
  return missing ? null : <img ref={ref} src={claudeIcon.url} alt="" width={size} height={size} className={className} onError={() => setMissing(true)} />;
}

const message = <span className="mcp-ticker-text"><strong>StartupBar is an official Claude connector.</strong> <span className="mcp-ticker-sub">Your startups. Your stats. Inside your AI assistant.</span></span>;
const offer = <span className="mcp-ticker-text"><strong>Christmas gift: 50% off everything.</strong> <span className="mcp-ticker-sub">Clicks, listings, Supporter and ads, until 1 January.</span></span>;

const SLIDE_MS = 6000;

// On phones the message scrolls like a station sign; the second copy makes the loop seamless.
const ticker = (m: React.ReactNode) => <p><span className="mcp-ticker">{m}<span className="mcp-ticker-copy" aria-hidden="true">{m}</span></span></p>;

/** The strip under the header. During the Christmas offer it takes turns between the Claude connector and the offer. */
export function McpAnnouncement() {
  const showOffer = clickOfferActive();
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (!showOffer || paused) return;
    const t = window.setInterval(() => setSlide((n) => (n + 1) % 2), SLIDE_MS);
    return () => window.clearInterval(t);
  }, [showOffer, paused]);
  const on = (i: number) => !showOffer || slide === i;

  return <aside className="mcp-announcement" aria-label="Announcements"
    onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
    onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
    <div className="mcp-slides">
      <div className="mcp-announcement-inner mcp-slide" data-on={on(0)} aria-hidden={!on(0)} inert={!on(0) || undefined}>
        <span className="mcp-announcement-icon" aria-hidden="true"><ClaudeIcon size={20} className="mcp-announcement-logo" /></span>
        {ticker(message)}
        <Button asChild variant="ghost" className="mcp-announcement-link"><a href={CLAUDE_CONNECTOR_URL} target="_blank" rel="noopener noreferrer">Add to Claude <ArrowUpRight size={16} /></a></Button>
        <Button asChild variant="ghost" className="mcp-announcement-guide"><Link to="/docs/mcp">Setup guide</Link></Button>
      </div>
      {showOffer && (
        <div className="mcp-announcement-inner mcp-slide" data-on={on(1)} aria-hidden={!on(1)} inert={!on(1) || undefined}>
          <span className="mcp-announcement-icon mcp-announcement-tree" aria-hidden="true">🎄</span>
          {ticker(offer)}
          <Button asChild variant="ghost" className="mcp-announcement-link"><Link to="/pricing">See prices <ArrowUpRight size={16} /></Link></Button>
          <span className="mcp-announcement-guide mcp-announcement-code">Code {XMAS_OFFER.code} applied for you</span>
        </div>
      )}
    </div>
  </aside>;
}
