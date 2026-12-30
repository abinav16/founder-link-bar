import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { offerUsd, usd } from "@/lib/checkout-plans";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, Minus, Plus, RotateCcw, Rotate3D } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CityPicker } from "@/components/city/CityPicker";
import { NoWebGLBoundary } from "@/components/city/NoWebGLBoundary";
import { hasGraphics } from "@/components/city/graphics";
import { StartupFavicon } from "@/components/StartupFavicon";
import type { CameraCommand, CityBillboard, CityPlaque, CityStat } from "@/components/city/CityScene";
const cityLogoUrl = (id: string) => `/api/public/city-logo?id=${encodeURIComponent(id)}`;
import { BID_MIN_CENTS, formatUsd, trackBidClick, useBidBoard, withBidUtm } from "@/lib/bid";
import { sendBannerEvent } from "@/components/BannerAd";
import { pickBanners } from "@/lib/banner-ads.functions";
import { getLeaderboard, type LeaderboardRow } from "@/lib/leaderboard.functions";
import { BANNER_WEEKLY_CENTS } from "@/lib/banner-ads";

import type { StartupCard, NetworkStats } from "@/lib/network-dashboard.functions";
import { cityStartups } from "@/lib/city-startups";

// The 3D high street: a pill-shaped island where every startup is a small shop.
const CityScene = lazy(() => import("@/components/city/CityScene"));

const noCity = <div className="city-noglobe">The 3D city needs a graphics card. Every startup is listed below.</div>;

const compact = (n: number) => Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

export default function StartupCity({ startups: all, stats }: { startups: StartupCard[]; stats: NetworkStats }) {
  // Every approved listing belongs in the city, even before its first view.
  const startups = useMemo(() => cityStartups(all), [all]);
  const [graphics] = useState(hasGraphics);
  const [rotate, setRotate] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [command, setCommand] = useState<CameraCommand>({ kind: "reset", nonce: 0 });
  const selected = startups.find((s) => s.id === selectedId) ?? null;
  const cmd = (kind: CameraCommand["kind"]) => setCommand((c) => ({ kind, nonce: c.nonce + 1 }));

  // Billboard: live paid banners take turns; a "your ad here" card fills a free slot.
  const navigate = useNavigate();
  const { data: banners = [] } = useQuery({ queryKey: ["banners"], queryFn: () => pickBanners(), staleTime: 60_000 });
  const liveAds = useMemo(() => banners.filter((b) => Date.parse(b.expires_at) > Date.now() && b.desktop_image_url), [banners]);
  const [adIndex, setAdIndex] = useState(0);
  useEffect(() => {
    if (liveAds.length < 2) return;
    const t = window.setInterval(() => setAdIndex((i) => i + 1), 9000);
    return () => window.clearInterval(t);
  }, [liveAds.length]);
  const ad = liveAds.length ? liveAds[adIndex % liveAds.length] : null;
  const viewed = useRef(new Set<string>());
  useEffect(() => {
    if (ad && !viewed.current.has(ad.id)) {
      viewed.current.add(ad.id);
      sendBannerEvent(ad.id, "view");
    }
  }, [ad]);
  const billboard = useMemo<CityBillboard>(() => ad
    ? {
        id: ad.id,
        image: ad.desktop_image_url,
        label: ad.headline || ad.advertiser_name,
        sponsored: true,
        onClick: () => { sendBannerEvent(ad.id, "click"); window.open(ad.destination_url, "_blank", "noopener,noreferrer"); },
      }
    : {
        id: "house",
        image: null,
        label: "Your ad here",
        price: usd(offerUsd(BANNER_WEEKLY_CENTS / 100)),
        sponsored: false,
        onClick: () => navigate({ to: "/advertise/new", search: { type: "banner" } }),
      }, [ad, navigate]);

  // StartupBid #1 on the plaza stage.
  const bidBoard = useBidBoard();
  const leader = bidBoard.data?.[0] ?? null;
  const bidLogo = (displayUrl: string, bidId: string) => {
    const h = (u: string) => { try { return new URL(u.startsWith("http") ? u : `https://${u}`).hostname.replace(/^www\./, ""); } catch { return ""; } };
    const match = all.find((x) => x.website_url && h(x.website_url) === h(displayUrl));
    return match ? cityLogoUrl(match.id) : `/api/public/city-logo?bid=${encodeURIComponent(bidId)}`;
  };
  const topBid = useMemo<CityPlaque>(() => {
    const outbid = () => navigate({ to: "/startupbid" });
    if (!leader) return { key: "bid-open", ground: "Top Bidder", caption: "STARTUPBID #1", unit: "CLAIM FOR", name: "Open spot", logo: null, amount: formatUsd(BID_MIN_CENTS), ctas: [{ label: `Claim #1 · ${formatUsd(BID_MIN_CENTS)}`, onClick: outbid }] };
    return {
      key: `bid:${leader.id}:${leader.total_cents}`,
      ground: "Top Bidder",
      caption: "#1 ON STARTUPBID",
      unit: "TOTAL BID",
      name: leader.name,
      logo: bidLogo(leader.display_url, leader.id),
      amount: formatUsd(leader.total_cents),
      ctas: [
        { label: leader.name, onClick: () => { void trackBidClick(leader.id); window.open(withBidUtm(leader.target_url), "_blank", "noopener"); } },
        { label: "StartupBid", onClick: outbid },
      ],
    };
  }, [leader, navigate]);

  // Today's leaders, the same numbers as the Leaderboard's "Today" range.
  const board = useQuery({ queryKey: ["leaderboard"], queryFn: () => getLeaderboard(), staleTime: 60_000, refetchInterval: 120_000 });
  const todayLeader = (kind: "seen" | "given"): CityPlaque => {
    const value = (r: LeaderboardRow) => (kind === "seen" ? r.dailyImpressions[6] : r.dailyGiven[6]) ?? 0;
    const rows = board.data ? (kind === "seen" ? board.data.rowsByReceived : board.data.rowsByGiven) : [];
    const top = rows.reduce<LeaderboardRow | null>((best, r) => (value(r) > (best ? value(best) : 0) ? r : best), null);
    const caption = kind === "seen" ? "MOST SEEN TODAY" : "TOP CONTRIBUTOR TODAY";
    const unit = kind === "seen" ? "VIEWS" : "GIVEN";
    const ground = kind === "seen" ? "Most Seen" : "Top Contributor";
    const toBoard = { label: "Leaderboard", onClick: () => navigate({ to: "/leaderboard" }) };
    if (!top) return { key: `${kind}-none`, ground, caption, unit, name: "No activity yet", logo: null, amount: "0", ctas: [toBoard] };
    const inCity = startups.some((x) => x.id === top.id);
    return {
      key: `${kind}:${top.id}:${value(top)}`,
      ground, caption, unit,
      name: top.name,
      logo: cityLogoUrl(top.id),
      amount: compact(value(top)),
      ctas: inCity ? [{ label: top.name, onClick: () => setSelectedId(top.id) }, toBoard] : [toBoard],
    };
  };
  const seenPlaque = useMemo(() => todayLeader("seen"), [board.data, startups]);
  const givenPlaque = useMemo(() => todayLeader("given"), [board.data, startups]);
  const plaques = useMemo(() => (bidBoard.isLoading ? [] : [seenPlaque, topBid, givenPlaque]), [bidBoard.isLoading, seenPlaque, topBid, givenPlaque]);

  const poolStats = useMemo<CityStat[]>(() => [
    { value: String(startups.length), label: "Approved startups" },
    { value: compact(stats.totalImpressions), label: "Impressions" },
    { value: compact(stats.totalClicks), label: "Clicks" },
  ], [startups.length, stats.totalImpressions, stats.totalClicks]);

  return <section className="startup-city" aria-label="Startup City">
    <h2 className="sr-only">Startup City</h2>
    <ul className="sr-only">{poolStats.map((st) => <li key={st.label}>{st.value} {st.label}</li>)}</ul>
    <div className="city-shell">
      <div className="city-stage" role="img" aria-label={`3D city with ${startups.length} approved startup towers`}>
        {graphics ? <NoWebGLBoundary fallback={noCity}><Suspense fallback={<div className="city-loading" />}>
          <div className="city-view"><CityScene startups={startups} selectedId={selectedId} onSelect={setSelectedId} autoRotate={rotate} command={command} billboard={billboard} plaques={plaques} stats={poolStats} /></div>
        </Suspense></NoWebGLBoundary> : noCity}
      </div>
      <div className="city-toolbar">
        <CityPicker startups={startups} selectedId={selectedId} onSelect={(id) => { setSelectedId(id); if (!id) cmd("reset"); }} />
        <div className="city-tools"><Button variant="ghost" size="icon" title="Rotate city" aria-label="Rotate city" aria-pressed={rotate} onClick={() => setRotate(!rotate)}><Rotate3D /></Button><Button variant="ghost" size="icon" title="Zoom in" aria-label="Zoom in" onClick={() => cmd("zoomIn")}><Plus /></Button><Button variant="ghost" size="icon" title="Zoom out" aria-label="Zoom out" onClick={() => cmd("zoomOut")}><Minus /></Button><Button variant="ghost" size="icon" title="Reset city view" aria-label="Reset city view" onClick={() => { setSelectedId(null); cmd("reset"); }}><RotateCcw /></Button></div>
        <Button asChild variant="link" className="city-join"><Link to="/apply">Join<span className="city-join-more">the city</span> <ArrowUpRight /></Link></Button>
      </div>
    </div>
    {selected && <div className="city-selected"><StartupFavicon url={selected.website_url} logoUrl={selected.logo_url} name={selected.name} size={36} /><div><strong>{selected.name}{selected.supporter && <> <span className="nw-supporter-tag">Supporter</span></>}</strong><span>{compact(selected.impressions)} impressions · {compact(selected.clicks)} clicks</span></div>{selected.slug && <Button asChild variant="outline" size="sm"><Link to="/startup/$slug" params={{ slug: selected.slug }}>View startup <ArrowUpRight /></Link></Button>}</div>}
  </section>;
}
