import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { isChristmasSeason } from "@/components/ChristmasTouch";
import { useEffect, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { ExchangeDemo } from "@/components/welcome/ExchangeDemo";
import { LogoOrbit, type WelcomeStartup } from "@/components/welcome/LogoOrbit";
import { Milestones } from "@/components/welcome/Milestones";
import { SitePreview } from "@/components/welcome/SitePreview";
import { Closing, Extras, Network, Questions, Results, WelcomeFooter } from "@/components/welcome/WelcomeSections";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { title: "StartupBar — Free traffic exchange for founders" },
      { name: "description", content: "Add one line of code to your site. A 36px bar shows another founder's startup, and yours appears on theirs. Free traffic exchange." },
      { property: "og:title", content: "StartupBar — Free traffic exchange for founders" },
      { property: "og:description", content: "Add one line of code to your site. A 36px bar shows another founder's startup, and yours appears on theirs. Free traffic exchange." },
      { name: "twitter:title", content: "StartupBar — Free traffic exchange for founders" },
      { name: "twitter:description", content: "Add one line of code to your site. A 36px bar shows another founder's startup, and yours appears on theirs. Free traffic exchange." },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: "https://startupbar.co/" },
    ],
    links: [
      { rel: "canonical", href: "https://startupbar.co/" },
    ],
    scripts: [{
      type: "application/ld+json",
      children: JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebSite",
            "name": "StartupBar",
            "url": "https://startupbar.co",
          },
          {
            "@type": "Organization",
            "name": "StartupBar",
            "url": "https://startupbar.co",
            "logo": "https://startupbar.co/favicon.png",
          },
        ],
      }),
    }],
  }),
  component: Landing,
});

/** "myapp.com", "@myapp.com" or a full link -> a loadable URL, or null while it is still being typed. */
function readSite(input: string): { href: string; host: string } | null {
  const raw = input.trim().replace(/^@/, "").replace(/\s+/g, "");
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    // Require label(s) + a TLD of at least 2 letters, e.g. "acme.co", "a.b.io".
    if (!/^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}$/i.test(url.hostname)) return null;
    return { href: url.toString(), host: url.hostname.replace(/^www\./, "") };
  } catch {
    return null;
  }
}

function Landing() {
  const navigate = useNavigate();
  const [startups, setStartups] = useState<WelcomeStartup[]>([]);
  const [ownLogo, setOwnLogo] = useState<string>();
  const [siteInput, setSiteInput] = useState("");
  const [site, setSite] = useState<{ href: string; host: string } | null>(null);

  useEffect(() => {
    void supabase.from("startups").select("id, slug, name, description, website_url, logo_url").eq("status", "approved").then(({ data }) => {
      if (!data?.length) return;
      setOwnLogo(data.find((s) => /\/\/(www\.)?startupbar\.co/i.test(s.website_url))?.logo_url ?? undefined);
      setStartups([...data].sort(() => Math.random() - 0.5));
    });
  }, []);

  // Load the preview as soon as the text looks like a real address.
  useEffect(() => {
    if (!siteInput.trim()) { setSite(null); return; }
    const next = readSite(siteInput);
    if (!next) return;
    const timer = window.setTimeout(() => setSite(next), 350);
    return () => window.clearTimeout(timer);
  }, [siteInput]);

  async function goApply() {
    const raw = siteInput.trim().replace(/^@/, "");
    // Re-validate with the Auth server rather than trusting cached state,
    // so a stale tab still sends logged-in users straight to /apply.
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      void navigate({ to: "/apply", search: raw ? ({ url: raw } as never) : undefined });
      return;
    }
    // Not logged in: remember the site so /apply can pick it up after sign in.
    try {
      sessionStorage.setItem("startupbar:auth-next", "/apply");
      if (raw) sessionStorage.setItem("startupbar:apply-url", raw);
    } catch { /* ignore */ }
    void navigate({ to: "/auth" });
  }

  return (
    <div className="wl">
      <SiteHeader />
      <main>
        <section className="wl-hero">
          <LogoOrbit startups={startups} variant="rings" />
          <div className="wl-hero-copy">
            {isChristmasSeason() && <div className="xmas-hero"><span aria-hidden="true">🎄</span>Merry Christmas from StartupBar</div>}
            <h1>Founders helping founders get their first traffic.</h1>
            <p>Put a small bar on your site. Your startup appears on theirs.</p>
            <form onSubmit={(e) => { e.preventDefault(); void goApply(); }}>
              <input value={siteInput} onChange={(e) => setSiteInput(e.target.value)} placeholder="yourstartup.com" aria-label="Your startup’s website" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} />
              <button type="submit">Join free <ArrowRight aria-hidden="true" /></button>
            </form>
            {site
              ? <a href="#try" className="wl-hero-note">See the bar on {site.host} <ArrowRight className="is-down" aria-hidden="true" /></a>
              : <p className="wl-hero-note"><Check aria-hidden="true" /> First listing free forever. No card required.</p>}
          </div>
          <LogoOrbit startups={startups} variant="dial" />
        </section>
        <div id="try"><SitePreview startups={startups} url={site?.href ?? null} host={site?.host ?? null} /></div>
        <ExchangeDemo startups={startups} siteHost={site?.host ?? null} />
        <Network logo={ownLogo} />
        <Results />
        <Extras startup={startups[0]} />
        <Milestones />
        <Questions />
        <Closing startups={startups} />
      </main>
      <WelcomeFooter />
    </div>
  );
}
