import { ClientOnly, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Plus } from "lucide-react";
import { LiveVisitorMap } from "@/components/LiveVisitorMap";
import { CLAUDE_CONNECTOR_URL, ClaudeIcon } from "@/components/McpAnnouncement";
import { StartupLogo } from "@/components/apply/StartupLogo";
import { formatUsd, useBidBoard } from "@/lib/bid";
import { CLICK_PACKS, packPriceUsd, usd } from "@/lib/checkout-plans";
import { LogoOrbit, type WelcomeStartup } from "./LogoOrbit";

export function Network({ logo }: { logo?: string }) {
  return (
    <section className="wl-section">
      <div className="wl-title is-row">
        <h2>It’s happening<br />right now.</h2>
        <Link to="/network" className="wl-btn is-soft">Explore the network <ArrowRight /></Link>
      </div>
      <div className="wl-map">
        <ClientOnly fallback={<div className="wl-map-wait" role="status">Loading live visitors…</div>}>
          <LiveVisitorMap networkMode title="Live network activity" startupName="StartupBar" startupLogoUrl={logo} />
        </ClientOnly>
      </div>
    </section>
  );
}

const DAYS = [["Mon", 34], ["Tue", 42], ["Wed", 38], ["Thu", 57], ["Fri", 71], ["Sat", 63], ["Sun", 92]] as const;

export function Results() {
  return (
    <section className="wl-section">
      <div className="wl-title">
        <h2>See who found you.</h2>
        <p>Your dashboard shows every view, every click and the sites they came from. Signup tracking is there when you want it.</p>
      </div>
      <div className="wl-results">
        <div className="wl-panel wl-dash" aria-hidden="true">
          <div className="wl-dash-chart">
            <p>Views this week <small>Example</small></p>
            <strong>1,284</strong>
            <div>{DAYS.map(([day, h]) => <span key={day}><i style={{ height: `${h}%` }} />{day}</span>)}</div>
          </div>
          <div className="wl-dash-tile"><p>Clicks</p><strong>37</strong></div>
          <div className="wl-dash-tile is-dark"><p>Signups</p><strong>5</strong></div>
        </div>
        <div className="wl-claude">
          <div className="wl-chat" aria-hidden="true">
            <small>Example chat</small>
            <p className="is-you">How did my startup do this week?</p>
            <div><ClaudeIcon size={26} /><p>1,284 views and 37 clicks, your best week yet. Sunday brought the most visitors.</p></div>
            <p className="is-you">Who sent the most?</p>
          </div>
          <h3>Or just ask Claude.</h3>
          <p>StartupBar is an official Claude connector. It also works with Cursor and ChatGPT.</p>
          <div>
            <a href={CLAUDE_CONNECTOR_URL} target="_blank" rel="noopener noreferrer" className="wl-btn is-light">Add to Claude <ArrowUpRight /></a>
            <Link to="/docs/mcp" className="wl-btn is-ghost">Setup guide</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Extras({ startup }: { startup?: WelcomeStartup }) {
  const { data: board } = useBidBoard();
  const cheapest = CLICK_PACKS[0]!;
  return (
    <section className="wl-section">
      <div className="wl-title">
        <h2>Free to join.<br />More when you want it.</h2>
        <p>Your first startup is free forever. These are here for launch week, or whenever you feel like a push.</p>
      </div>
      <div className="wl-extras">
        <Link to="/apply" className="wl-extra is-gold">
          <div className="wl-gold-card" aria-hidden="true">
            <StartupLogo url={startup?.website_url ?? ""} name={startup?.name ?? ""} size={46} />
            <span><strong>{startup?.name ?? "Your startup"}</strong><small>{startup?.description ?? "Highlighted across the network"}</small></span>
          </div>
          <h3>Guaranteed clicks</h3>
          <p>A gold spot across the network until every click you bought has arrived.</p>
          <span className="wl-more">From {usd(packPriceUsd(cheapest))} for {cheapest.clicks} clicks <ArrowRight /></span>
        </Link>
        <Link to="/startupbid" className="wl-extra is-board">
          <ol aria-label="StartupBid top startups">
            {(board ?? []).slice(0, 4).map((row) => (
              <li key={row.id}><i>{row.rank}</i><StartupLogo url={row.display_url} name={row.display_url} size={34} /><strong>{row.display_url}</strong><span>{formatUsd(row.total_cents)}</span></li>
            ))}
            {!board?.length && <li className="is-open">The top spot is open.</li>}
          </ol>
          <h3>StartupBid</h3>
          <p>A public board where the highest bid sits on top. No bar needed.</p>
          <span className="wl-more">See the live board <ArrowRight /></span>
        </Link>
        <Link to="/pricing" className="wl-extra is-supporter">
          <h3>Supporter</h3>
          <p>Stay in the network without showing the bar on your site. It’s also how an app without a website joins.</p>
          <span className="wl-more">See pricing <ArrowRight /></span>
        </Link>
        <Link to="/advertise" className="wl-extra is-ads">
          <h3>Banner ads</h3>
          <p>Put a launch in front of founders with a banner or a spot in the Sunday newsletter.</p>
          <span className="wl-more">Explore advertising <ArrowRight /></span>
        </Link>
      </div>
    </section>
  );
}

const QUESTIONS = [
  ["Is it really free?", "Yes. Your first startup is listed free forever while you show the bar. Paid upgrades are optional, and you never need one to stay in the network."],
  ["Will it match my website?", "The bar picks up your site’s background and text colors by itself. Type your address at the top of this page to see it on your own site."],
  ["Can I list a phone app?", "Yes. Add your App Store and Google Play links, and on a phone the bar opens the right store. If your app has a website, joining is free. If it has none, it joins as a Supporter and there is nothing to install."],
  ["What happens after I apply?", "You add the bar to your site, right away or later from your dashboard. Once we see it there, a person reviews your startup. After approval, it starts appearing on other founders’ sites."],
  ["Are clicks the same as signups?", "No. Views, clicks and signups are counted separately. Signup tracking is optional and uses the bar you already installed."],
];

export function Questions() {
  return (
    <section className="wl-section wl-faq">
      <div>
        <h2>Good questions.</h2>
        <Link to="/faq" className="wl-btn is-soft">All answers <ArrowRight /></Link>
      </div>
      <div>{QUESTIONS.map(([q, a]) => <details key={q}><summary>{q}<Plus aria-hidden="true" /></summary><p>{a}</p></details>)}</div>
    </section>
  );
}

export function Closing({ startups }: { startups: WelcomeStartup[] }) {
  return (
    <section className="wl-closing">
      <div>
        <h2>There’s room<br />for your startup.</h2>
        <Link to="/apply" className="wl-btn is-light">Add your startup <ArrowRight /></Link>
        <p>First listing free forever. No card required.</p>
      </div>
      <LogoOrbit startups={startups} variant="dial" />
    </section>
  );
}

export function WelcomeFooter() {
  return (
    <footer className="wl-footer">
      <div>
        <div><Link to="/" className="wl-footer-brand"><i />StartupBar</Link><p>Built for founders, by founders.</p></div>
        <nav aria-label="Discover"><strong>Discover</strong><Link to="/network">Network</Link><Link to="/leaderboard">Leaderboard</Link><Link to="/startupbid">StartupBid</Link><Link to="/blog">Blog</Link></nav>
        <nav aria-label="Get started"><strong>Get started</strong><Link to="/apply">Add your startup</Link><Link to="/pricing">Pricing</Link><Link to="/advertise">Advertise</Link></nav>
        <nav aria-label="Claude"><strong>Claude</strong><a href={CLAUDE_CONNECTOR_URL} target="_blank" rel="noopener noreferrer" className="wl-footer-claude"><ClaudeIcon size={16} />Add to Claude <ArrowUpRight aria-hidden="true" /></a><Link to="/docs/mcp">Setup guide</Link></nav>
        <nav aria-label="Help"><strong>Help</strong><Link to="/faq">FAQ</Link><a href="mailto:hello@startupbar.co">Contact</a><a href="https://x.com/danielabinav16" target="_blank" rel="noopener noreferrer">Follow on X</a></nav>
      </div>
      <p><span>© {new Date().getFullYear()} StartupBar</span><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></p>
    </footer>
  );
}
