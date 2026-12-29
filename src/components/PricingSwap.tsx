import { useEffect, useState } from "react";
import { StartupFavicon } from "@/components/StartupFavicon";
import { LiveBar } from "@/components/welcome/LiveBar";
import type { WelcomeStartup } from "@/components/welcome/LogoOrbit";
import { supabase } from "@/integrations/supabase/client";
import { isAppOnly } from "@/lib/app-links";
import { readSite } from "@/lib/read-site";

const YOU = { name: "Your startup", description: "Your one line goes here", website_url: "" };

/** Why joining costs nothing: your site shows a member, and their site shows you. */
export function PricingSwap() {
  const [members, setMembers] = useState<WelcomeStartup[]>([]);
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    void supabase.from("startups").select("id, slug, name, description, website_url, logo_url").eq("status", "approved").not("logo_url", "is", null).then(({ data }) => {
      const ok = ((data ?? []) as WelcomeStartup[]).filter((s) => !isAppOnly(s.website_url) && s.name.length <= 14 && !/\/\/(www\.)?startupbar\.co/i.test(s.website_url));
      setMembers(ok.sort(() => Math.random() - 0.5).slice(0, 8));
    });
  }, []);
  useEffect(() => {
    if (members.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setTurn((t) => t + 1), 4200);
    return () => window.clearInterval(timer);
  }, [members.length]);

  const m = members[turn % Math.max(1, members.length)];
  const them = m ?? { name: "Another startup", description: "Built by a founder like you", website_url: "" };
  return (
    <div className="pr-swap" aria-hidden="true">
      <figure>
        <div className="pr-win mock-blend mock-blend-0">
          <div className="wl-chrome"><i /><i /><i /><span>yourstartup.com</span></div>
          <LiveBar startup={them} />
          <div className="pr-win-page"><b>Your site</b><u /><u /><div><i /><i /><i /></div></div>
        </div>
        <figcaption>You show them</figcaption>
      </figure>
      <figure>
        <div className="pr-win is-them mock-blend mock-blend-0">
          <div className="wl-chrome"><i /><i /><i /><span>{(m && readSite(m.website_url)?.host) || "theirstartup.com"}</span></div>
          <LiveBar startup={YOU} />
          <div className="pr-win-page" key={them.name}>
            <b>{m && <StartupFavicon url={m.website_url} name={m.name} logoUrl={m.logo_url} size={40} alt="" />}{them.name}</b>
            <p>{them.description}</p>
            <div><i /><i /><i /></div>
          </div>
        </div>
        <figcaption>They show you</figcaption>
      </figure>
      <strong className="pr-swap-free">$0</strong>
    </div>
  );
}
