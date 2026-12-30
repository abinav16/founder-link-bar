import { jsonLd } from "@/lib/json-ld";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { isChristmasSeason } from "@/components/ChristmasTouch";
import { useEffect, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { StoreMark } from "@/components/AppBits";
import { Apps } from "@/components/welcome/Apps";
import { ExchangeDemo } from "@/components/welcome/ExchangeDemo";
import { LogoOrbit, type WelcomeStartup } from "@/components/welcome/LogoOrbit";
import { Milestones } from "@/components/welcome/Milestones";
import { SitePreview } from "@/components/welcome/SitePreview";
import { Closing, Extras, Network, Questions, Results, WelcomeFooter } from "@/components/welcome/WelcomeSections";
import { supabase } from "@/integrations/supabase/client";
import { startApplicationFor } from "@/lib/apply-draft";
import { isAppOnly } from "@/lib/app-links";
import { readSite } from "@/lib/read-site";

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
      children: jsonLd({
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
    // A store page has no room for the bar, so there is nothing to preview.
    if (!siteInput.trim() || isAppOnly(siteInput)) { setSite(null); return; }
    const next = readSite(siteInput);
    if (!next) return;
    const timer = window.setTimeout(() => setSite(next), 350);
    return () => window.clearTimeout(timer);
  }, [siteInput]);

  // Straight to the form for everyone. Signing in comes later, in a popup there.
  function goApply() {
    const raw = siteInput.trim().replace(/^@/, "");
    if (!raw) { void navigate({ to: "/apply" }); return; }
    const url = readSite(raw)?.href.replace(/\/$/, "") ?? raw;
    startApplicationFor(url);
    void navigate({ to: "/apply", search: { url } as never });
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
            <p>Put a small bar on your site. Your startup or app appears on theirs.</p>
            <form onSubmit={(e) => { e.preventDefault(); goApply(); }}>
              <input value={siteInput} onChange={(e) => setSiteInput(e.target.value)} placeholder="Website or app link" aria-label="Your website or app store link" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} />
              <button type="submit">{isAppOnly(siteInput) ? "Continue" : "Join free"} <ArrowRight aria-hidden="true" /></button>
            </form>
            <a href="#apps" className="wl-hero-apps"><StoreMark store="apple" /><StoreMark store="google" />App Store and Google Play apps welcome</a>
            {site
              ? <a href="#try" className="wl-hero-note">See the bar on {site.host} <ArrowRight className="is-down" aria-hidden="true" /></a>
              : <p className="wl-hero-note"><Check aria-hidden="true" /> {isAppOnly(siteInput) ? "We’ll fill in your app’s name and icon." : "First listing free forever. No card required."}</p>}
          </div>
          <LogoOrbit startups={startups} variant="dial" />
        </section>
        <div id="try"><SitePreview startups={startups} url={site?.href ?? null} host={site?.host ?? null} /></div>
        <ExchangeDemo startups={startups} siteHost={site?.host ?? null} />
        <Apps />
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
