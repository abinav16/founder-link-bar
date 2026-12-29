import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { StartupFavicon } from "@/components/StartupFavicon";
import { LiveBar } from "@/components/welcome/LiveBar";
import type { WelcomeStartup } from "@/components/welcome/LogoOrbit";
import { WelcomeFooter } from "@/components/welcome/WelcomeSections";
import { supabase } from "@/integrations/supabase/client";
import { startApplicationFor } from "@/lib/apply-draft";
import { barVisit } from "@/lib/bar-visit";
import { NETWORK_FACTS } from "@/lib/blog";
import { isAppOnly } from "@/lib/app-links";
import { nameFromHost, readSite } from "@/lib/read-site";

// Where the STARTUPBAR pill on founders' sites leads. It is only for people who
// have just seen the bar, so search engines are asked to skip it.
export const Route = createFileRoute("/from-the-bar")({
  head: () => ({
    meta: [
      { title: "Put your startup in the bar — StartupBar" },
      { name: "description", content: "Add a small bar to your site and get your startup shown on other founders’ sites, for free." },
      { name: "robots", content: "noindex, follow" },
    ],
    links: [{ rel: "canonical", href: "https://startupbar.co/from-the-bar" }],
  }),
  component: FromTheBar,
});

const siteOf = (url: string) => readSite(url)?.host.toLowerCase();

function FromTheBar() {
  const navigate = useNavigate();
  const field = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState("");
  const [site, setSite] = useState<{ href: string; host: string } | null>(null);
  const [origin, setOrigin] = useState<WelcomeStartup | null>(null);
  const [faces, setFaces] = useState<WelcomeStartup[]>([]);

  // Name the site only when it really is one of ours: the link can be edited by anyone.
  useEffect(() => {
    const bar = barVisit();
    void supabase.from("startups").select("id, slug, name, description, website_url, logo_url").eq("status", "approved").then(({ data }) => {
      const all = (data ?? []) as WelcomeStartup[];
      const from = bar ? all.find((s) => { const host = siteOf(s.website_url); return !!host && (host === bar || bar.endsWith(`.${host}`)); }) : undefined;
      setOrigin(from ?? null);
      // Only startups with a logo of their own, so the row never shows blank icons.
      setFaces(all.filter((s) => s.logo_url && s !== from && siteOf(s.website_url) !== "startupbar.co").sort(() => Math.random() - 0.5).slice(0, 7));
    });
  }, []);

  useEffect(() => {
    const next = isAppOnly(input) ? null : readSite(input);
    if (!next) { if (!input.trim() || isAppOnly(input)) setSite(null); return; }
    const timer = window.setTimeout(() => setSite(next), 350);
    return () => window.clearTimeout(timer);
  }, [input]);

  function go() {
    const raw = input.trim().replace(/^@/, "");
    if (!raw) { field.current?.focus(); return; }
    const url = readSite(raw)?.href.replace(/\/$/, "") ?? raw;
    startApplicationFor(url);
    void navigate({ to: "/apply", search: { url } as never });
  }

  const [[sites], , [shown]] = NETWORK_FACTS.facts;
  const originHost = origin ? siteOf(origin.website_url) : null;
  return (
    <div className="wl">
      <SiteHeader />
      <main>
        <section className="ftb">
          <p className="ftb-from">
            {origin
              ? <span key={origin.id}>You just saw this bar on {origin.logo_url && <StartupFavicon url={origin.website_url} name={origin.name} logoUrl={origin.logo_url} size={22} alt="" className="shrink-0 rounded-md" />}<strong>{origin.name}</strong></span>
              : <span>You just saw this bar on a founder’s site</span>}
          </p>
          <h1>Get your startup shown on other founders’ sites. Free.</h1>
          <p className="ftb-how">Add this small bar to your site. It shows their startups to your visitors, and yours to theirs.</p>
          <form onSubmit={(e) => { e.preventDefault(); go(); }}>
            <input ref={field} value={input} onChange={(e) => setInput(e.target.value)} placeholder="yourstartup.com" aria-label="Your startup’s website" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} />
            <button type="submit">{isAppOnly(input) ? "Add my app" : "Add my startup, free"} <ArrowRight aria-hidden="true" /></button>
          </form>
          <div className="ftb-proof">
            <div aria-hidden="true">{faces.map((s) => <span key={s.id}><StartupFavicon url={s.website_url} name={s.name} logoUrl={s.logo_url} size={26} alt="" /></span>)}</div>
            <p>Already on <strong>{sites} startup sites</strong>. A typical startup was shown <strong>{shown} times</strong> in 30 days.</p>
          </div>
        </section>

        <div className="ftb-stage mock-blend mock-blend-0">
          <div className="wl-browser">
            <div className="wl-chrome" aria-hidden="true"><i /><i /><i /><span>{originHost ?? "another-founder.com"}</span></div>
            <div className={site ? "ftb-bar is-yours" : "ftb-bar"} aria-live="polite">
              <LiveBar startup={site
                ? { name: nameFromHost(site.host), description: "Your one line goes here", website_url: site.href }
                : { name: "Your startup", description: "Your one line goes here", website_url: "" }} />
            </div>
            <div className="ftb-page mock-blend-surface" aria-hidden="true">
              <strong>{origin?.name ?? "Another founder’s site"}</strong>
              <p>{origin?.description ?? "Their visitors see your startup, and can click through to you."}</p>
              <div><i /><i /><i /></div>
            </div>
          </div>
        </div>

        <section className="ftb-facts">
          <ul>
            <li><strong>One line of code</strong>Paste it into your site and the bar appears, in your site’s own colors.</li>
            <li><strong>Everyone takes turns</strong>The more visitors your site brings, the more often you’re shown.</li>
            <li><strong>Views and clicks</strong>Your dashboard shows what you got, day by day.</li>
          </ul>
          <Link to="/" className="wl-btn is-soft">See how it works <ArrowRight aria-hidden="true" /></Link>
        </section>
      </main>
      <WelcomeFooter />
    </div>
  );
}
