import { useEffect, useRef, useState } from "react";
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

const offer = <span className="mcp-ticker-text"><strong>Christmas gift: 50% off everything.</strong> <span className="mcp-ticker-sub">Clicks, listings, Supporter and ads, until 1 January.</span></span>;

/** The strip under the header: the Christmas offer while it runs, nothing otherwise. On phones the message scrolls; the second copy makes the loop seamless. */
export function McpAnnouncement() {
  if (!clickOfferActive()) return null;
  return <aside className="mcp-announcement" aria-label="Christmas offer">
    <div className="mcp-announcement-inner">
      <span className="mcp-announcement-icon mcp-announcement-tree" aria-hidden="true">🎄</span>
      <p><span className="mcp-ticker">{offer}<span className="mcp-ticker-copy" aria-hidden="true">{offer}</span></span></p>
      <Button asChild variant="ghost" className="mcp-announcement-link"><Link to="/pricing">See prices <ArrowUpRight size={16} /></Link></Button>
      <span className="mcp-announcement-guide mcp-announcement-code">Code {XMAS_OFFER.code} applied for you</span>
    </div>
  </aside>;
}
