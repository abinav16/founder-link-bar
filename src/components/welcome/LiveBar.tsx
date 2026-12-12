import { ArrowRight, Info, X } from "lucide-react";
import { StartupFavicon } from "@/components/StartupFavicon";
import { StartupLogo } from "@/components/apply/StartupLogo";

export interface BarStartup { name: string; description: string; website_url: string; logo_url?: string | null }

/** The bar as visitors see it. Colors come from the --mock-* tokens of the page around it. */
export function LiveBar({ startup, href }: { startup: BarStartup; href?: string }) {
  const cta = <>Try free <ArrowRight aria-hidden="true" /></>;
  return (
    <div className="wl-bar mock-blend-surface">
      <span className="wl-bar-icon"><Info /></span>
      <span className="wl-bar-brand">STARTUPBAR</span>
      <div key={startup.name} className="wl-bar-startup">
        {startup.website_url ? <StartupFavicon url={startup.website_url} name={startup.name} logoUrl={startup.logo_url} size={16} className="shrink-0 rounded-sm" /> : <StartupLogo url="" name={startup.name} size={16} />}
        <strong>{startup.name}</strong>
        <span>{startup.description}</span>
      </div>
      {href ? <a className="wl-bar-cta" href={href} target="_blank" rel="noopener noreferrer">{cta}</a> : <span className="wl-bar-cta">{cta}</span>}
      <span className="wl-bar-icon"><X /></span>
    </div>
  );
}
