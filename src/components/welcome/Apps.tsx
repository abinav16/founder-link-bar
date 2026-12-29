import { Link } from "@tanstack/react-router";
import { ArrowRight, Plus } from "lucide-react";
import { StoreMark } from "@/components/AppBits";
import { XMAS_OFFER, clickOfferActive, offerUsd, usd } from "@/lib/checkout-plans";
import { SUPPORTER_PRICES_USD } from "@/lib/supporter";

const TERMS = [["monthly", "month"], ["yearly", "year"]] as const;

/** Both Supporter prices. During the offer, the normal price is crossed out and the renewal price is said in words. */
function SupporterPrices() {
  const offer = clickOfferActive();
  return (
    <>
      {offer && <p className="wl-apps-offer"><span aria-hidden="true">🎄</span>Christmas offer: {XMAS_OFFER.pct}% off until 1 January</p>}
      <dl className="wl-apps-prices">
        {TERMS.map(([term, every]) => {
          const full = SUPPORTER_PRICES_USD[term];
          return (
            <div key={term}>
              <dt>{offer && <s aria-label={`Normal price ${usd(full)}`}>{usd(full)}</s>}<strong>{usd(offerUsd(full))}</strong></dt>
              <dd>{offer ? <>first {every}, then {usd(full)} a {every}</> : <>a {every}</>}</dd>
            </div>
          );
        })}
      </dl>
    </>
  );
}

/** Phone apps can join too: what a visitor sees, and the two ways in. */
export function Apps() {
  return (
    <section id="apps" className="wl-section">
      <div className="wl-title">
        <h2>Made an app?<br />Bring it too.</h2>
        <p>iPhone and Android apps are welcome. On a phone, one tap in the bar opens the right store.</p>
      </div>
      <div className="wl-apps">
        <div className="wl-panel wl-apps-stage" aria-hidden="true">
          <div className="wl-phone">
            <div className="wl-phone-bar"><i><Plus /></i><strong>Your app</strong><span>Get the app</span></div>
            <b /><u /><u /><em /><u /><u />
          </div>
          <ArrowRight className="wl-apps-go" />
          <div className="wl-phone is-store">
            <i><Plus /></i><strong>Your app</strong><small>Your one line</small><span>Get</span>
            <div><em /><em /></div>
          </div>
        </div>
        <div className="wl-apps-ways">
          <div>
            <h3>My app has a website</h3>
            <p>Put the bar on your website and your first listing is free. On a computer, people visit your website.</p>
          </div>
          <div>
            <h3>I only have an app</h3>
            <p>Join as a Supporter. There’s nothing to install.</p>
            <SupporterPrices />
          </div>
          <Link to="/apply" className="wl-btn is-light">Add my app <ArrowRight /></Link>
          <span className="wl-apps-stores"><StoreMark store="apple" />App Store <StoreMark store="google" />Google Play</span>
        </div>
      </div>
    </section>
  );
}
