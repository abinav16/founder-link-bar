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
import { nameFromHost, readSite } from "@/lib/read-site";

// Where the STARTUPBAR pill on founders' sites leads. It is only for people who
// have just seen the bar, so search engines are asked to skip it.
export const Route = createFileRoute("/from-the-bar")({
  head: () => ({
    meta: [
      { title: "Put your startup in the bar — StartupBar" },
      { name: "description", content: "You just saw the bar on a founder’s site. Your startup can be in it, for free." },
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

  // Name the site only when it really is one of ours: the link can be edited by anyone.
  useEffect(() => {
    const bar = barVisit();
    if (!bar) return;
    void supabase.from("startups").select("id, slug, name, description, website_url, logo_url").eq("status", "approved").then(({ data }) => {
      const same = (s: WelcomeStartup) => { const host = siteOf(s.website_url); return !!host && (host === bar || bar.endsWith(`.${host}`)); };
      setOrigin((data as WelcomeStartup[] | null)?.find(same) ?? null);
    });
  }, []);

  useEffect(() => {
    const next = readSite(input);
    if (!next) { if (!input.trim()) setSite(null); return; }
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

  const originHost = origin ? siteOf(origin.website_url) : null;
  return (
    <div className="wl">
      <SiteHeader />
      <main>
        <section className="ftb">
          <p className="ftb-from">
            {origin
              ? <span key={origin.id}>You just saw this bar on <StartupFavicon url={origin.website_url} name={origin.name} logoUrl={origin.logo_url} size={22} alt="" className="shrink-0 rounded-md" /> <strong>{origin.name}</strong></span>
              : <span>You just saw this bar on a founder’s site</span>}
          </p>
          <h1>Your startup could be in it.</h1>
          <form onSubmit={(e) => { e.preventDefault(); go(); }}>
            <input ref={field} value={input} onChange={(e) => setInput(e.target.value)} placeholder="yourstartup.com" aria-label="Your startup’s website" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} />
            <button type="submit">Put mine in, free <ArrowRight aria-hidden="true" /></button>
          </form>
          <p className="ftb-note">Type your address and watch the bar below. Your first startup is free, no card needed.</p>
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
            <li><strong>One line of code</strong>The bar goes on your site, and your visitors see other startups too.</li>
            <li><strong>{NETWORK_FACTS.facts[0][0]} startup sites</strong>They show the bar to their visitors, and your startup takes turns in it.</li>
            <li><strong>Views and clicks</strong>Your dashboard shows what you got, day by day.</li>
          </ul>
          <Link to="/" className="wl-btn is-soft">See how it works <ArrowRight aria-hidden="true" /></Link>
        </section>
      </main>
      <WelcomeFooter />
    </div>
  );
}
