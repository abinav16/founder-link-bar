import { Button } from "@/components/ui/button";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ArrowRight, Check, Clock, Crown, DollarSign, Globe, Layers, MousePointerClick, Receipt, Rocket, ShieldCheck, Sparkles } from "lucide-react";
import { SUPPORTER_EXPECT, SUPPORTER_PRICES_USD, SUPPORTER_SPOTS, type SupporterPlanTerm } from "@/lib/supporter";
import { SupporterTermPicker, spotsLabel, useSupporterSpots } from "@/components/SupporterTerm";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { CLICK_PACKS, clickOfferActive, offerUsd, packPriceUsd, packSavingsPct, perClick, supporterPrices, usd, XMAS_OFFER } from "@/lib/checkout-plans";
import { ClickPrice, OfferPrice, XmasTag } from "@/components/ClickPrice";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing | StartupBar" },
      { name: "description", content: "StartupBar pricing: first startup listing free forever, extra listings $9.99 one-time, and Guaranteed Clicks packs from $49 one-time. Supporter: $19/month or $149/year. Payments processed by Dodo Payments." },
      { property: "og:title", content: "Pricing | StartupBar" },
      { property: "og:description", content: "First listing free. Extra listings $9.99 one-time. Guaranteed Clicks from $49 one-time. Supporter: $19/month or $149/year, cancel renewal anytime." },
      { property: "og:url", content: "https://startupbar.co/pricing" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://startupbar.co/pricing" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Product",
          name: "StartupBar listings and Guaranteed Clicks",
          description: "Startup listings in the StartupBar traffic exchange network, plus one-time Guaranteed Clicks packs.",
          brand: { "@type": "Brand", name: "StartupBar" },
          offers: [
            ...CLICK_PACKS.map(pack => ({
              "@type": "Offer",
              name: `${pack.clicks} Guaranteed Clicks`,
              description: "One-time click pack with Gold listing highlights; bot-filtered delivery after startup approval.",
              price: String(packPriceUsd(pack)),
              priceCurrency: "USD",
              url: "https://startupbar.co/pricing",
              availability: "https://schema.org/InStock",
            })),
            {
              "@type": "Offer",
              name: "First listing",
              price: "0",
              priceCurrency: "USD",
              url: "https://startupbar.co/pricing",
              availability: "https://schema.org/InStock",
            },
            {
              "@type": "Offer",
              name: "Additional listing",
              price: "9.99",
              priceCurrency: "USD",
              url: "https://startupbar.co/pricing",
              availability: "https://schema.org/InStock",
            },
            {
              "@type": "Offer",
              name: "Supporter membership",
              description: `$${SUPPORTER_PRICES_USD.monthly} USD per month or $${SUPPORTER_PRICES_USD.yearly} USD per year, taxes included.`,
              price: String(SUPPORTER_PRICES_USD.monthly),
              priceCurrency: "USD",
              url: "https://startupbar.co/pricing",
              availability: "https://schema.org/InStock",
            },
                      ],
        }),
      },
    ],
  }),
  component: PricingPage,
});


type Membership = { loading: boolean; signedIn: boolean; listings: number };

function useMembership(): Membership {
  const [state, setState] = useState<Membership>({ loading: true, signedIn: false, listings: 0 });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) {
        if (!cancelled) setState({ loading: false, signedIn: false, listings: 0 });
        return;
      }
      const { count } = await supabase
        .from("startups")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .neq("status", "rejected");
      if (!cancelled) setState({ loading: false, signedIn: true, listings: count ?? 0 });
    }

    load();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => { load(); });
    return () => { cancelled = true; subscription.unsubscribe(); };
  }, []);

  return state;
}

function PricingPage() {
  const { loading, signedIn, listings } = useMembership();
  const [pack, setPack] = useState(2);
  const [term, setTerm] = useState<SupporterPlanTerm>("monthly");
  const spots = useSupporterSpots();
  const every = term === "monthly" ? "month" : "year";
  const sel = CLICK_PACKS[pack];

  const freeCta = loading ? null : !signedIn ? <Link to="/apply" className="pr-btn">Join free <ArrowRight className="size-4" /></Link>
    : listings > 0 ? <Link to="/dashboard" className="pr-btn pr-btn-ghost">Free listing active · Dashboard</Link>
    : <Link to="/apply" className="pr-btn">List your startup free <ArrowRight className="size-4" /></Link>;
  const extraCta = loading ? null : !signedIn ? <Link to="/auth" className="pr-btn pr-btn-ghost">Sign in to add another</Link>
    : listings === 0 ? <span className="pr-btn pr-btn-ghost is-disabled">List your first startup first</span>
    : <Link to="/apply" className="pr-btn">Add another startup <ArrowRight className="size-4" /></Link>;

  const plans = [
    { tag: "Start here", name: "First listing", price: "$0", unit: "forever", icon: Rocket, cta: freeCta, items: ["One startup in the network", "Your bar shown on every member site", "Public startup profile", "Impressions and clicks dashboard", "Leaderboard and network listing"] },
    { tag: "More startups", name: "Extra listing", price: <OfferPrice full={9.99} />, unit: "one time, per listing", icon: Layers, cta: extraCta, items: ["Everything in the first listing", "Another startup on the same account", "Paid once, no subscription", "Reviewed before it goes live"] },
    { tag: "No bar needed", name: "Supporter", price: <OfferPrice full={SUPPORTER_PRICES_USD[term]} />, unit: clickOfferActive() ? `first ${every}, then $${SUPPORTER_PRICES_USD[term]}/${every}` : `per ${every}`, icon: Crown, gold: true, cta: spots === 0 ? <span className="pr-btn pr-btn-ghost is-disabled">{spotsLabel(0)}</span> : <><Link to="/apply" search={{ plan: "supporter", term } as never} className="pr-btn">Become a Supporter <ArrowRight className="size-4" /></Link><p className="pr-spots">{spotsLabel(spots)}</p></>, items: ["Nothing shown on your site", SUPPORTER_EXPECT, ...(term === "yearly" ? ["One Sunday newsletter spot"] : []), "Full listing, profile and dashboard", "Gold highlight with a Supporter tag", "Top share of the network, like our biggest free members", "Extra turns on startupbar.co and a card in our blog", "Cancel renewal anytime"] },
  ];

  return (
    <DashboardLayout fullWidth>
      <div className="adx pr">
        <section className="adx-wrap pr-hero">
          <p className="adx-eyebrow"><Sparkles className="size-3.5" /> Pricing</p>
          <h1>Free to join. <span>Pay only to grow faster.</span></h1>
          <p className="adx-lead">Your first startup is free forever. Everything else is a clear one time payment, except Supporter.</p>
          <div className="pr-loop" aria-hidden="true">
            <div className="pr-node"><Globe className="size-5" /><strong>Your site</strong><small>shows the bar</small></div>
            <div className="pr-path"><i /><i /><i /></div>
            <div className="pr-node pr-node-center"><b className="adx-capsule" /><strong>StartupBar network</strong><small>{"shares visitors fairly"}</small></div>
            <div className="pr-path"><i /><i /><i /></div>
            <div className="pr-node"><MousePointerClick className="size-5" /><strong>Your startup</strong><small>gets clicks back</small></div>
          </div>
        </section>

        <section className="adx-wrap">
          <div className="pr-plans">{plans.map((p, i) => (
            <article key={p.name} id={p.gold ? "supporter" : undefined} className={`scroll-mt-24 pr-plan ${p.gold ? "is-gold" : ""}`} style={{ animationDelay: `${i * 120}ms` }}>
              <span className="adx-plan-badge">{p.tag}</span>
              <div className="adx-plan-icon"><p.icon className="size-5" /></div>
              <h3>{p.name}</h3>
              {p.name !== "First listing" && <XmasTag className="mt-2" />}
              <p className="adx-plan-price">{p.price}</p><p className="adx-plan-unit">{p.unit}</p>
              {p.gold && <SupporterTermPicker value={term} onChange={setTerm} />}
              <ul>{p.items.map((t) => <li key={t}><Check className="size-4" />{t}</li>)}</ul>
              <div className="mt-auto">{p.cta ?? <span className="pr-btn pr-btn-ghost is-disabled">Loading…</span>}</div>
            </article>
          ))}</div>
        </section>

        <section id="clicks" className="adx-wrap pr-clicks scroll-mt-24">
          <div className="pr-clicks-copy">
            <p className="adx-eyebrow">Guaranteed clicks</p>
            <h2>Want more visitors? Buy clicks, once.</h2>
            {clickOfferActive() && <p className="xmas-offer"><span aria-hidden="true">🎄</span>Christmas gift: everything is half price until 1 January. Code {XMAS_OFFER.code} is applied for you at checkout.</p>}
            <p className="adx-lead">Your startup is highlighted on the Network and Leaderboard and goes first in the bar, until every real click is delivered.</p>
            <div className="pr-packs" role="radiogroup">{CLICK_PACKS.map((c, i) => (
              <Button variant="ghost" key={c.clicks} role="radio" aria-checked={pack === i} onClick={() => setPack(i)} className="pr-pack">
                <strong>{c.clicks.toLocaleString()}</strong><small>clicks</small><em><ClickPrice pack={c} /></em>
                {packSavingsPct(c) > 0 && <span>Save {packSavingsPct(c)}%</span>}
              </Button>
            ))}</div>
            <div className="flex flex-wrap items-center gap-4 mt-6">
              <Link to="/apply" className="pr-btn">Get {sel.clicks.toLocaleString()} clicks for {usd(packPriceUsd(sel))} <ArrowRight className="size-4" /></Link>
              <Link to="/dashboard" className="text-sm underline underline-offset-4">Already listed? Buy from your dashboard</Link>
            </div>
          </div>
          <div className="pr-order" aria-live="polite">
            <div className="pr-order-head">
              <div><p className="pr-order-label">Your pack</p><p className="pr-order-clicks">{sel.clicks.toLocaleString()} <span>clicks</span></p></div>
              <div className="pr-order-price"><strong>{usd(packPriceUsd(sel))}</strong>{clickOfferActive() ? <span><s>{usd(sel.priceUsd)}</s> one time</span> : <span>one time</span>}</div>
            </div>
            <p className="pr-order-rate">${perClick(sel).toFixed(2)} per click{packSavingsPct(sel) > 0 ? ` · ${packSavingsPct(sel)}% less than 100` : ""}</p>
            <div className="pr-rates" aria-label="Price per click by pack">{CLICK_PACKS.map((c, i) => (
              <button type="button" key={c.clicks} aria-pressed={pack === i} onClick={() => setPack(i)} className="pr-rate">
                <span>{c.clicks.toLocaleString()}</span>
                <i><b style={{ width: `${(perClick(c) / perClick(CLICK_PACKS[0])) * 100}%`, animationDelay: `${i * 90}ms` }} /></i>
                <em>${perClick(c).toFixed(2)}</em>
              </button>
            ))}</div>
            <ul className="pr-order-list">{[
              "Highlighted on the Network and Leaderboard",
              "First in line in the bar",
              "Only real clicks, bots filtered out",
              "Pay once, never renews",
            ].map((t) => <li key={t}><Check className="size-4" />{t}</li>)}</ul>
            <p className="pr-order-foot">Delivery starts once your startup is approved.</p>
          </div>
        </section>

        <section className="adx-wrap adx-steps-wrap">
          <p className="adx-eyebrow">How paying works</p><h2>Simple and safe.</h2>
          <div className="pr-facts">{[
            [ShieldCheck, "Secure checkout", "Payments run through Dodo Payments. We never see your card."],
            [Receipt, "One time payments", "Listings and click packs never renew."],
            [Clock, "Supporter renews", `${supporterPrices()}. Cancel renewal anytime.`],
            [DollarSign, "Prices in USD", "Taxes are calculated and shown at checkout."],
          ].map(([I, t, b]) => { const Icon = I as typeof ShieldCheck; return <div key={t as string} className="pr-fact"><Icon className="size-5" /><strong>{t as string}</strong><p>{b as string}</p></div>; })}</div>
        </section>

        <section className="adx-wrap adx-faq"><h2>Questions</h2><div>{[
          ["How do I pay for an extra listing?", `Sign in, open Apply and add your startup. If you already have a listing, you pay ${usd(offerUsd(9.99))} at a secure Dodo checkout and it is submitted for review automatically.`],
          ["When do guaranteed clicks start?", "Delivery starts when your startup is approved. Your gold highlight stays on until the full pack is delivered."],
          ["What does Supporter include?", "You are listed without showing the bar on your site. You get the same top share of the network as our biggest free members, shown most on sites where people click, plus extra turns in the bar on startupbar.co and a gold highlight. It does not change your leaderboard position or promise a number of clicks."],
          ["Click pack or Supporter?", "Buy a click pack if you want visitors now: the number of clicks is guaranteed. Choose Supporter if you want to stay visible without the bar on your site. It costs a little more per click, and clicks aren’t guaranteed."],
          ["How do you know what a Supporter gets?", "Our first Supporter was shown 844 times in 7 days, and the bar brought 2 clicks. Across the network, about 4 in every 1,000 views become a click. We work out the monthly numbers from those."],
          [`Why only ${SUPPORTER_SPOTS} Supporter spots?`, "Supporters are shown without showing anyone else. With too many, free members would get fewer views."],
          ["Can I get a refund?", "Payments are final, with one exception: if an extra listing has not gone live within 30 days, we refund its listing fee in full. If something you paid for did not appear, email hello@startupbar.co with your receipt and we will fix it at no extra cost."],
        ].map(([q, a]) => <details key={q}><summary>{q}<span>+</span></summary><p>{a}</p></details>)}</div></section>

        <section className="adx-end"><div className="adx-wrap"><h2>Start free today.</h2><Link to="/apply" className="pr-btn pr-btn-invert">List your startup <ArrowRight className="size-4" /></Link></div></section>
      </div>
    </DashboardLayout>
  );
}
