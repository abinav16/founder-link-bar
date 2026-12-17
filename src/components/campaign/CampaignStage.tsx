import { lazy, Suspense, useMemo } from "react";
import { offerUsd, usd } from "@/lib/checkout-plans";
import { useQuery } from "@tanstack/react-query";
import { Building2, Loader2, Mail, Monitor, Smartphone } from "lucide-react";
import { BannerCreative } from "@/components/BannerAd";
import type { CameraCommand, CityBillboard } from "@/components/city/CityScene";
import { StartupFavicon } from "@/components/StartupFavicon";
import { NoWebGLBoundary } from "@/components/city/NoWebGLBoundary";
import { BANNER_WEEKLY_CENTS } from "@/lib/banner-ads";
import { getLeaderboard } from "@/lib/leaderboard.functions";
import { getNetworkDashboard } from "@/lib/network-dashboard.functions";

// Presentation only: these scenes never record views or clicks.

export type StageBanner = { name: string; alt: string; destination: string; desktop: string; mobile: string };
export type Scene = "network" | "city" | "phone";

const compact = (n: number) => Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** Real neighbours from the public leaderboard, so the preview looks like the live page. */
function useNeighbours() {
  const { data } = useQuery({ queryKey: ["leaderboard"], queryFn: () => getLeaderboard(), staleTime: 60_000 });
  return data?.rowsByReceived.slice(4, 8) ?? [];
}
type Neighbour = ReturnType<typeof useNeighbours>[number];

function NeighbourRow({ s }: { s?: Neighbour }) {
  if (!s) return <div className="cs-row" aria-hidden="true"><i className="cs-sk cs-sk-logo" /><div><i className="cs-sk" style={{ width: "42%" }} /><i className="cs-sk" style={{ width: "68%" }} /></div></div>;
  return (
    <div className="cs-row">
      <StartupFavicon url={s.website_url} name={s.name} logoUrl={s.logo_url} size={32} className="cs-row-logo" />
      <div><strong>{s.name}</strong><small>{s.description}</small></div>
      <span>{compact(s.impressions)}<small>views</small></span>
    </div>
  );
}

function EmptyAd({ name, size }: { name: string; size: string }) {
  return <div className="cs-empty-ad"><i className="cs-capsule" /><strong>{name || "Your ad here."}</strong><small>{size}</small></div>;
}

function NetworkScene({ banner, rows }: { banner: StageBanner; rows: Neighbour[] }) {
  return (
    <div className="cs-browser">
      <div className="cs-browser-bar" aria-hidden="true"><i /><i /><i /><span>startupbar.co/network</span></div>
      <div className="cs-browser-page">
        <NeighbourRow s={rows[0]} /><NeighbourRow s={rows[1]} />
        <div className="cs-ad cs-ad-wide">
          {banner.desktop ? <BannerCreative b={toCreative(banner)} preview="desktop" /> : <EmptyAd name={banner.name} size="1200 × 200" />}
        </div>
        <NeighbourRow s={rows[2]} /><NeighbourRow s={rows[3]} />
      </div>
    </div>
  );
}

function PhoneScene({ banner, rows }: { banner: StageBanner; rows: Neighbour[] }) {
  return (
    <div className="cs-phone">
      <div className="cs-phone-top"><i className="cs-capsule" /> StartupBar</div>
      <NeighbourRow s={rows[0]} /><NeighbourRow s={rows[1]} />
      <div className="cs-ad cs-ad-tall">
        {banner.mobile ? <BannerCreative b={toCreative(banner)} preview="mobile" /> : <EmptyAd name={banner.name} size="600 × 300" />}
      </div>
      <NeighbourRow s={rows[2]} />
    </div>
  );
}

// The same 3D city visitors see, loaded only when this tab is opened.
const RealCity = lazy(() => import("@/components/city/CityScene"));
const STILL: CameraCommand = { kind: "reset", nonce: 0 };
const noop = () => {};

/** Until artwork is added, the board carries the advertiser's name. */
function namePlate(name: string): string | null {
  if (!name) return null;
  const c = document.createElement("canvas");
  c.width = 1200;
  c.height = 200;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = "#0d0d0d";
  g.fillRect(0, 0, 1200, 200);
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.roundRect(60, 83, 76, 34, 17);
  g.fill();
  let size = 84;
  const font = () => { g.font = `700 ${size}px "Inter", "Helvetica Neue", Arial, sans-serif`; };
  font();
  while (g.measureText(name).width > 880 && size > 32) { size -= 4; font(); }
  g.textBaseline = "middle";
  g.fillText(name, 168, 104);
  return c.toDataURL();
}

function CityPreview({ banner }: { banner: StageBanner }) {
  const { data, isError } = useQuery({ queryKey: ["city-preview"], queryFn: () => getNetworkDashboard({}), staleTime: 300_000 });
  const startups = useMemo(() => (data?.recentStartups ?? []).filter((s) => (s.impressions_24h ?? 0) > 0), [data]);
  const image = useMemo(() => banner.desktop || namePlate(banner.name), [banner.desktop, banner.name]);
  const billboard = useMemo<CityBillboard>(() => ({ id: "preview", image, label: banner.name || "Your ad here", price: usd(offerUsd(BANNER_WEEKLY_CENTS / 100)), sponsored: Boolean(image), onClick: noop }), [image, banner.name]);
  const waiting = <div className="cs-city-wait">{isError ? "The city didn't load. Your banner will still run there." : <><Loader2 className="animate-spin" /> Opening the city…</>}</div>;
  return (
    <div className="cs-city" role="img" aria-label={`Startup City billboard showing ${banner.name || "your ad"}`}>
      {startups.length ? <NoWebGLBoundary fallback={waiting}><Suspense fallback={waiting}><RealCity startups={startups} selectedId={null} onSelect={noop} autoRotate={false} command={STILL} billboard={billboard} view="billboard" /></Suspense></NoWebGLBoundary> : waiting}
    </div>
  );
}

const toCreative = (b: StageBanner) => ({ advertiser_name: b.name, headline: b.alt, destination_url: b.destination, desktop_image_url: b.desktop, mobile_image_url: b.mobile });

const SCENES: { id: Scene; label: string; icon: typeof Monitor; note: string }[] = [
  { id: "network", label: "Network", icon: Monitor, note: "Placed between every 6 startups on the Network page. Also runs on the Leaderboard and startup profiles." },
  { id: "city", label: "Startup City", icon: Building2, note: "Both billboards in the 3D city on the Network page. Live ads take turns on screen." },
  { id: "phone", label: "Phone", icon: Smartphone, note: "Your 2:1 banner replaces the wide one on small screens." },
];

export function BannerStage({ banner, scene, onScene }: { banner: StageBanner; scene: Scene; onScene: (s: Scene) => void }) {
  const rows = useNeighbours();
  const active = SCENES.find((s) => s.id === scene)!;
  return (
    <aside className="cs-stage" aria-label="Live preview of your banner">
      <div className="cs-scene-tabs" role="group" aria-label="Where your banner appears">
        {SCENES.map((s) => <button type="button" key={s.id} aria-pressed={scene === s.id} onClick={() => onScene(s.id)}><s.icon />{s.label}</button>)}
      </div>
      <div className="cs-scene" key={scene}>
        {scene === "network" ? <NetworkScene banner={banner} rows={rows} /> : scene === "city" ? <CityPreview banner={banner} /> : <PhoneScene banner={banner} rows={rows} />}
      </div>
      <p className="cs-stage-note">{active.note}</p>
    </aside>
  );
}

export type StageStartup = { name: string; website_url: string; logo_url: string | null; description: string | null };

export function GoldStage({ startup }: { startup?: StageStartup }) {
  const rows = useNeighbours();
  return (
    <aside className="cs-stage" aria-label="Preview of the gold highlight">
      <div className="cs-scene">
        <div className="cs-browser">
          <div className="cs-browser-bar" aria-hidden="true"><i /><i /><i /><span>startupbar.co/leaderboard</span></div>
          <div className="cs-browser-page">
            <div className="cs-row cs-row-gold">
              {startup ? <StartupFavicon url={startup.website_url} name={startup.name} logoUrl={startup.logo_url} size={32} className="cs-row-logo" /> : <i className="cs-capsule" />}
              <div><strong>{startup?.name ?? "Your startup"}</strong><small>{startup?.description || "Your one line description"}</small></div>
              <span className="cs-gold-tag">shown first</span>
            </div>
            {[0, 1, 2, 3].map((i) => <NeighbourRow key={i} s={rows[i]} />)}
          </div>
        </div>
      </div>
      <p className="cs-stage-note">Your own listing, highlighted until every click in your pack is delivered.</p>
    </aside>
  );
}

export function NewsletterStage({ startup }: { startup?: StageStartup }) {
  return (
    <aside className="cs-stage" aria-label="Preview of the newsletter sponsorship">
      <div className="cs-scene">
        <div className="cs-email">
          <div className="cs-email-head"><img src="/favicon.png" alt="" /><div><strong>StartupBar Weekly</strong><small>Sunday</small></div><Mail size={16} /></div>
          <div className="cs-email-body" >
            <i className="cs-sk" style={{ width: "58%", height: 14 }} /><i className="cs-sk" style={{ width: "92%" }} /><i className="cs-sk" style={{ width: "76%" }} />
            <div className="cs-email-sponsor">
              <small>This week's sponsor</small>
              <div>
                {startup ? <StartupFavicon url={startup.website_url} name={startup.name} logoUrl={startup.logo_url} size={36} className="cs-row-logo" /> : <i className="cs-sk cs-sk-logo" />}
                <span><strong>{startup?.name ?? "Your startup"}</strong><small>{startup?.description || "Your one line description"}</small></span>
              </div>
            </div>
            <i className="cs-sk" style={{ width: "44%", height: 14 }} /><i className="cs-sk" style={{ width: "88%" }} /><i className="cs-sk" style={{ width: "64%" }} />
          </div>
        </div>
      </div>
      <p className="cs-stage-note">One sponsor per Sunday, clearly labelled, sent to the whole founder list.</p>
    </aside>
  );
}
