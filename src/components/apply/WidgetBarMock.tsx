import { useEffect, useState } from "react";
import { Info, X } from "lucide-react";
import { StartupFavicon } from "@/components/StartupFavicon";
import { StartupLogo } from "./StartupLogo";

/**
 * Replica of the live bar (widget.bar.tsx): same 36px height, type sizes, "Try free"
 * button, scrolling line on phones and fade between startups. Colors come from --mock-* tokens.
 */
export function WidgetBarMock({ name, desc, url, placement, mobile = false, logoUrl, getApp = false }: {
  name: string; desc: string; url: string; placement: "top" | "bottom"; mobile?: boolean; logoUrl?: string; getApp?: boolean;
}) {
  // The live bar fades to another member every few seconds, so the preview does too.
  const [turn, setTurn] = useState<"you" | "network">("you");
  const [visible, setVisible] = useState(true);
  useEffect(() => { setTurn("you"); setVisible(true); }, [name, desc, url]);
  useEffect(() => {
    let swap = 0;
    const hold = window.setTimeout(() => {
      setVisible(false);
      swap = window.setTimeout(() => { setTurn((t) => (t === "you" ? "network" : "you")); setVisible(true); }, 400);
    }, turn === "you" ? 9000 : 3500);
    return () => { window.clearTimeout(hold); window.clearTimeout(swap); };
  }, [turn, name, desc, url]);

  const you = turn === "you";
  const shown = you ? { name, desc } : { name: "Another founder", desc: "Startups across the network take turns here" };
  return (
    <div aria-label="Widget preview" className={`wmock mock-blend-surface ${mobile ? "is-mobile" : ""} ${placement === "top" ? "is-top" : "is-bottom"}`}>
      <span className="wmock-icon"><Info /></span>
      {!mobile && <span className="wmock-label">STARTUPBAR</span>}
      <div className={`wmock-content ${mobile ? "" : "is-centered"}`} style={{ opacity: visible ? 1 : 0 }}>
        {!you ? <span className="wmock-fav" />
          : url ? <StartupFavicon url={url} name={name} logoUrl={logoUrl} size={14} className="shrink-0 rounded-sm" />
          : <StartupLogo url="" name={name} size={14} />}
        <span className="wmock-name">{shown.name}</span>
        {mobile ? (
          <span className="wmock-marquee">
            <span className="sb-marquee-track">
              <span className="sb-marquee-item">· {shown.desc}</span>
              <span className="sb-marquee-item" aria-hidden="true">· {shown.desc}</span>
            </span>
          </span>
        ) : (
          <span className="wmock-desc">&nbsp;· {shown.desc}</span>
        )}
      </div>
      <span className="wmock-cta">{getApp && you ? "Get the app" : "Try free"}<span className="sb-visit-arrow" aria-hidden>→</span></span>
      {!mobile && <span className="wmock-icon"><X /></span>}
    </div>
  );
}
