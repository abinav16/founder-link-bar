import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { SitePreviewSurface } from "@/components/SitePreviewSurface";
import { resolveEmbedUrl } from "@/lib/preview-probe.functions";
import { resolveWidgetPalette, widgetMutedColor } from "@/lib/widget-palette";
import { LiveBar } from "./LiveBar";
import type { WelcomeStartup } from "./LogoOrbit";

const THEMES = ["Light", "Dark", "Blue", "Green", "Coral"];

/** The visitor's own site (or a sample one) with the real bar on top, in matching colors. */
export function SitePreview({ startups, url, host }: { startups: WelcomeStartup[]; url: string | null; host: string | null }) {
  const [theme, setTheme] = useState(0);
  const [picked, setPicked] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (picked || url) return;
    const timer = window.setInterval(() => setTheme((t) => (t + 1) % THEMES.length), 4200);
    return () => window.clearInterval(timer);
  }, [picked, url]);
  useEffect(() => {
    if (startups.length < 2) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % startups.length), 3600);
    return () => window.clearInterval(timer);
  }, [startups.length]);

  const probe = useQuery({
    queryKey: ["embed-probe-colors-v2", url],
    queryFn: () => {
      if (!url) throw new Error("A preview URL is required");
      return resolveEmbedUrl({ data: { url } });
    },
    enabled: !!url,
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const palette = useMemo(() => {
    const p = url ? resolveWidgetPalette(probe.data?.bg, probe.data?.fg) : null;
    return p ? ({ "--mock-bg": p.background, "--mock-fg": p.foreground, "--mock-muted": widgetMutedColor(p) } as CSSProperties) : undefined;
  }, [url, probe.data]);

  const startup = startups[index];
  return (
    <section className="wl-try" aria-label="Preview the bar on a website">
      <div className="wl-panel">
        <header>
          <div>
            <h2>{host ? `Here it is on ${host}.` : "One small bar. That’s all you add."}</h2>
            <p>{host ? "Your site, with a fellow founder’s startup on top." : "36 pixels tall, and it takes on your site’s colors by itself."}</p>
          </div>
          {!url && (
            <div className="wl-swatches" role="group" aria-label="Sample site color">
              {THEMES.map((name, i) => <button key={name} type="button" className={`mock-blend mock-blend-${i}`} aria-label={name} title={name} aria-pressed={theme === i} onClick={() => { setPicked(true); setTheme(i); }} />)}
            </div>
          )}
        </header>
        <div className={`wl-browser mock-blend ${url ? "" : `mock-blend-${theme}`}`} style={palette}>
          <div className="wl-chrome" aria-hidden="true"><i /><i /><i /><span>{host ?? "yourstartup.com"}</span></div>
          <LiveBar startup={startup ?? { name: "StartupBar", description: "Founders helping founders get discovered", website_url: "https://startupbar.co" }} href={startup?.website_url} />
          {url ? <SitePreviewSurface url={url} heightCls="h-[380px] sm:h-[500px]" viewportWidth={1280} /> : (
            <div className="wl-sample mock-blend-surface" aria-hidden="true">
              <div className="wl-sample-nav"><b>Your startup</b><span /><span /><span /><i /></div>
              <div className="wl-sample-body">
                <div><strong>The thing you<br />stayed up building.</strong><span /><span /><i /></div>
                <div className="wl-sample-shot"><span /><span /><span /><span /><span /><span /></div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
