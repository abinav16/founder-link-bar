import type { ReactNode } from "react";
import { ArrowRight, ArrowUpRight, ChevronDown, ChevronsRight, Globe, Menu, Minus, Plus, Rotate3D, RotateCcw, Search, Star, Trophy, Zap } from "lucide-react";
import { StartupLogo } from "./StartupLogo";
import cityPreview from "@/assets/startup-city-preview.webp";
import { PhoneStatus } from "./DeviceFrames";

/**
 * Faithful miniatures of the live network and leaderboard pages, rendered at
 * real page widths and scaled down to fit the device screens.
 */

export type MockYou = { name: string; desc: string; url: string };
export type MockPage = "network" | "list" | "leaderboard";


/** Neutral placeholder line: other startups stay blank so yours stands out. */
function Bar({ w, h = 8, className = "" }: { w: string | number; h?: number; className?: string }) {
  return <span aria-hidden className={`block shrink-0 rounded-full bg-muted ${className}`} style={{ width: w, height: h }} />;
}

function GhostBox({ className = "", children }: { className?: string; children?: ReactNode }) {
  return <div aria-hidden className={`rounded-xl border border-border bg-card ${className}`}>{children}</div>;
}

function Logo({ small }: { small?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className={`${small ? "h-2 w-6" : "h-2.5 w-7"} rounded-full bg-foreground`} />
      <span className={`${small ? "text-[18px]" : "text-[22px]"} font-semibold text-foreground`}>StartupBar</span>
    </span>
  );
}

function DesktopHeader({ page }: { page: MockPage }) {
  const active = page === "leaderboard" ? "Leaderboard" : "Network";
  return (
    <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-border bg-card px-8">
      <Logo />
      <nav className="flex items-center gap-7 text-[15px] font-medium text-muted-foreground">
        {["Network", "Leaderboard", "StartupBid", "Advertise", "Pricing", "Apply"].map((l) => (
          <span key={l} className={l === active ? "text-foreground underline decoration-foreground/30 underline-offset-8" : ""}>{l}</span>
        ))}
      </nav>
      <span className="flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-[15px] font-medium text-background">Dashboard <ChevronsRight className="h-4 w-4" /></span>
    </div>
  );
}

/** A picture of the live Startup City with blank signs. It is scrolled partly out of view so Trending leads. */
function CityHero() {
  return (
    <div aria-hidden>
      <div className="relative h-[262px] overflow-hidden rounded-full border-2 border-foreground">
        <img src={cityPreview} alt="" className="absolute inset-0 h-full w-full object-cover object-bottom" />
      </div>
      <div className="mx-auto mt-3.5 flex h-12 w-fit items-center gap-5 rounded-full border border-border bg-card px-5 text-[14px] shadow-md">
        <span className="flex w-36 items-center justify-between">Whole city <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /></span>
        <Rotate3D className="h-4 w-4" /><Plus className="h-4 w-4" /><Minus className="h-4 w-4" /><RotateCcw className="h-4 w-4" />
        <span className="flex items-center gap-1.5 font-medium">Join the city <ArrowUpRight className="h-3.5 w-3.5" /></span>
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-[12px] font-medium uppercase tracking-[0.25em] text-muted-foreground">{children}</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

function GridCard({ name, founder, cat, desc, url, you, impressions, clicks }: { name: string; founder: string; cat: string; desc: string; url: string; you?: boolean; impressions: string; clicks: number }) {
  return (
    <div className={`relative flex flex-col gap-3 overflow-hidden rounded-2xl border p-5 ${you ? "sb-featured-row mk-you text-foreground" : "border-border bg-card"}`}>
      <div className="flex items-start gap-3.5">
        <span className="relative shrink-0">
          <StartupLogo url={url} name={name} size={42} />
          {you && <span className="absolute -right-1.5 -top-1.5 grid h-[18px] w-[18px] place-items-center rounded-full bg-featured-gold text-black ring-2 ring-[oklch(0.95_0.045_85)]"><Star className="h-2.5 w-2.5 fill-current" /></span>}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-bold">{name}</p>
          <p className={`mt-1 truncate text-[13px] ${you ? "text-foreground/65" : "text-muted-foreground"}`}>{founder}</p>
        </div>
        <span className={`grid h-8 w-8 place-items-center rounded-full ${you ? "bg-featured-gold text-featured-surface" : "bg-foreground text-background"}`}><ArrowRight className="h-4 w-4" /></span>
      </div>
      <span className={`self-start rounded-md border px-2 py-0.5 text-[12px] font-medium ${you ? "border-foreground/15 text-foreground/65" : "border-border bg-muted text-muted-foreground"}`}>{cat}</span>
      <p className={`line-clamp-2 text-[15px] leading-relaxed ${you ? "text-foreground/65" : "text-muted-foreground"}`}>{desc}</p>
      <div className={`grid grid-cols-3 rounded-xl border text-center ${you ? "border-foreground/15" : "border-border"}`}>
        {[["Joined", you ? "Today" : "4mo ago"], ["Impressions", impressions], ["Clicks", String(clicks)]].map(([l, v]) => (
          <div key={l} className="py-2">
            <p className={`text-[9.5px] font-semibold uppercase tracking-[0.06em] ${you ? "text-foreground/65" : "text-muted-foreground"}`}>{l}</p>
            <p className="text-[15px] font-semibold">{v}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function GhostCard() {
  return (
    <GhostBox className="flex flex-col gap-3 rounded-2xl p-5">
      <span className="flex items-center gap-2"><span className="h-10 w-10 rounded-xl bg-muted" /><span className="flex flex-1 flex-col gap-1.5"><Bar w="60%" h={10} /><Bar w="35%" h={6} /></span></span>
      <Bar w={64} h={14} className="rounded-md" />
      <Bar w="90%" h={7} /><Bar w="70%" h={7} />
      <span className="h-12 rounded-xl border border-border" />
    </GhostBox>
  );
}

function GhostRow({ mobile }: { mobile?: boolean }) {
  return (
    <div aria-hidden className="flex items-center gap-3 border-b border-border py-4">
      <span className="h-9 w-9 shrink-0 rounded-lg bg-muted" />
      <span className="flex flex-1 flex-col gap-2"><Bar w="35%" h={9} /><Bar w={mobile ? "75%" : "55%"} h={6} /></span>
      {!mobile && <Bar w={180} h={9} />}
    </div>
  );
}

function GhostBoardRow({ compact }: { compact?: boolean }) {
  return (
    <GhostBox className={`flex items-center gap-3 px-4 ${compact ? "py-3" : "py-4"}`}>
      <Bar w={14} h={8} />
      <span className="h-9 w-9 shrink-0 rounded-full bg-muted" />
      <span className="flex flex-1 flex-col gap-2"><Bar w="40%" h={9} /><Bar w="65%" h={6} /></span>
      {!compact && <Bar w={160} h={9} />}
    </GhostBox>
  );
}

function ListRow({ name, founder, cat, desc, url, you, impressions, clicks, mobile }: { name: string; founder: string; cat: string; desc: string; url: string; you?: boolean; impressions: string; clicks: number; mobile?: boolean }) {
  return (
    <div className={`relative overflow-hidden py-4 ${you ? "sb-featured-row mk-you my-1 rounded-xl border px-3" : "border-b border-border"}`}>
      <div className="relative z-10 flex items-start gap-3">
        <StartupLogo url={url} name={name} size={38} />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm font-semibold text-foreground">{name}</span>
            {you && <span className="shrink-0 rounded-full bg-featured-edge px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-featured-surface">Featured</span>}
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              <Globe className="h-3 w-3" /> {mobile ? "Visit" : "Visit site"} <ArrowUpRight className="h-2.5 w-2.5" />
            </span>
            {!mobile && <span className="rounded-md border border-border px-2 py-0.5 text-[10px] text-muted-foreground">{cat}</span>}
          </div>
          <p className="mt-1.5 truncate text-[12px] text-muted-foreground">{founder}</p>

          <p className="mt-2 truncate text-[13px] text-muted-foreground">{desc}</p>
        </div>
        {!mobile && (
          <div className="flex shrink-0 items-center gap-12 pt-1 text-[14px] font-semibold tabular-nums text-foreground">
            <span>{you ? "Today" : "1mo ago"}</span><span>{impressions}</span><span className="w-6 text-right">{clicks}</span>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-foreground text-background"><ArrowRight className="h-4 w-4" /></span>
          </div>
        )}
      </div>
    </div>
  );
}

function Top3({ you, compact }: { you: MockYou; compact?: boolean }) {
  const pad = compact ? "p-2.5" : "p-4";
  const num = compact ? "text-[18px]" : "text-[24px]";
  const nm = compact ? "text-[11px]" : "text-[14px]";
  return (
    <div className={`grid grid-cols-3 items-end ${compact ? "gap-1.5" : "gap-3"}`}>
      <div className={`featured-glass mk-you relative flex overflow-hidden flex-col items-center rounded-2xl border text-center text-featured-text ${pad}`}>
        <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-featured-gold">Featured</span>
        <span className="mt-1.5 rounded-[10px] ring-1 ring-white/25"><StartupLogo url={you.url} name={you.name} size={34} /></span>
        <p className={`mt-1.5 w-full truncate font-semibold ${nm}`}>{you.name}</p>
        <p className={`${num} font-semibold`}>105</p>
        <p className="text-[8px] uppercase tracking-[0.15em] text-featured-muted">Impressions today</p>
      </div>
      {[0, 1].map((k) => (
        <GhostBox key={k} className={`flex flex-col items-center gap-2 rounded-2xl ${compact ? "p-3" : "p-5"}`}>
          <span className="h-8 w-8 rounded-full bg-muted" />
          <Bar w="60%" h={8} /><Bar w="35%" h={14} /><Bar w="70%" h={5} />
        </GhostBox>
      ))}
    </div>
  );
}

function BoardRow({ rank, name, desc, url, impr, clicks, ctr, you, compact }: { rank: string; name: string; desc: string; url: string; impr: number; clicks: number; ctr: string; you?: boolean; compact?: boolean }) {
  return (
    <div className={`relative flex items-center gap-3 overflow-hidden rounded-xl border px-4 ${compact ? "py-2.5" : "py-3.5"} ${you ? "sb-featured-row mk-you" : "border-border bg-card"}`}>
      <span className="relative z-10 w-5 text-[12px]">{rank}</span>
      <span className="relative z-10"><StartupLogo url={url} name={name} size={36} /></span>
      <div className="relative z-10 min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-[14px] font-semibold text-foreground">{name}</span>
          {you && <span className="shrink-0 rounded-full bg-featured-edge px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-featured-surface">Featured</span>}
        </div>
        <p className="truncate text-[12px] text-muted-foreground">{desc}</p>
      </div>
      {!compact && (
        <div className="relative z-10 flex items-end gap-[3px]">
          {[4, 7, 5, 9, 6, 12, 8, 16, 10, 20].map((h, i) => <span key={i} className="w-[2px] bg-foreground/60" style={{ height: h }} />)}
        </div>
      )}
      <span className="relative z-10 w-12 text-right text-[16px] font-semibold tabular-nums text-foreground">{impr}</span>
      {!compact && <span className="relative z-10 w-12 text-right text-[16px] font-semibold tabular-nums text-foreground">{clicks}</span>}
      {!compact && <span className="relative z-10 w-14 text-right text-[16px] font-semibold tabular-nums text-foreground">{ctr}</span>}
    </div>
  );
}

function LeaderboardBody({ you, compact }: { you: MockYou; compact?: boolean }) {
  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground"><Trophy className="h-3.5 w-3.5" /> Network</p>
          <p className="text-[30px] font-bold tracking-tight text-foreground" style={{ fontFamily: "var(--font-display)" }}>Leaderboard</p>
        </div>
        {!compact && (
          <div className="flex text-[14px]">
            <span className="flex items-center gap-2 border-b-2 border-foreground px-6 pb-3 font-semibold text-foreground"><Trophy className="h-4 w-4" /> Most Seen</span>
            <span className="flex items-center gap-2 border-b border-border px-6 pb-3 text-muted-foreground"><Zap className="h-4 w-4" /> Top Contributors</span>
          </div>
        )}
      </div>
      <div className="flex gap-2 text-[13px]">
        <span className="rounded-full bg-foreground px-3.5 py-1.5 text-background">Today</span>
        <span className="rounded-full border border-border px-3.5 py-1.5 text-muted-foreground">This week</span>
        <span className="rounded-full border border-border px-3.5 py-1.5 text-muted-foreground">All time</span>
      </div>
      <div className={compact ? "" : "grid grid-cols-[1.9fr_1fr] gap-4"}>
        <Top3 you={you} compact={compact} />
        {!compact && (
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-border p-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} aria-hidden className="flex flex-col gap-2 rounded-xl bg-muted/60 p-3"><Bar w="40%" h={5} className="bg-border" /><Bar w="55%" h={14} className="bg-border" /></div>
            ))}
          </div>
        )}
      </div>
      <div className="space-y-2">
        <GhostBoardRow compact={compact} />
        <BoardRow compact={compact} you rank="2" name={you.name} desc={you.desc} url={you.url} impr={105} clicks={4} ctr="3.8%" />
        <GhostBoardRow compact={compact} />
        <GhostBoardRow compact={compact} />
      </div>
    </div>
  );
}

/** Static page diagrams: no live analytics or fabricated campaign delivery. */
function ProofRows() {
  return <div className="mt-3 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="flex items-center gap-2"><span className="h-7 w-7 shrink-0 rounded-md bg-muted" /><div className="flex flex-1 flex-col gap-2"><Bar w="70%" h={7} /><Bar w="45%" h={5} /></div></div>)}</div>;
}

function PanelTitle({ children, live }: { children: ReactNode; live?: boolean }) {
  return <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.12em]"><span>{children}</span>{live && <span className="flex items-center gap-1.5 normal-case tracking-normal"><i className="h-1.5 w-1.5 rounded-full bg-current" /> Live</span>}</div>;
}

function NetworkProof({ you }: { you: MockYou }) {
  return <aside className="space-y-3">
    <section className="rounded-2xl bg-foreground p-4 text-background">
      <PanelTitle live>Last 24 hours</PanelTitle>
      <div className="mt-4 grid grid-cols-3 gap-3 text-[11px] opacity-80">{["clicks sent", "views", "sites active"].map((label) => <div key={label}><span className="mb-2 block h-5 w-3/4 rounded-md bg-background/25" />{label}</div>)}</div>
    </section>
    <section className="rounded-2xl border border-border p-4">
      <PanelTitle>Network milestone</PanelTitle><Bar w="55%" h={16} className="mt-4" />
      <div className="mt-4 h-1.5 rounded-full bg-muted"><div className="h-full w-1/2 rounded-full bg-foreground" /></div>
    </section>
    <section className="rounded-2xl border border-border p-4">
      <PanelTitle live>Founder milestones</PanelTitle>
      <div className="mt-4 flex items-center gap-2.5"><StartupLogo url={you.url} name={you.name} size={28} /><div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold">{you.name}</p><p className="text-[11px] text-muted-foreground">Joined the network</p></div><span className="rounded-full bg-foreground px-2 py-0.5 text-[10px] font-semibold text-background">Today</span></div>
      <ProofRows />
    </section>
  </aside>;
}

function ActivityPanel() {
  return <aside className="space-y-5"><section className="rounded-2xl border border-border p-4"><PanelTitle>Network activity</PanelTitle><div className="mt-4 grid grid-cols-2 gap-2">{[0, 1, 2, 3].map((i) => <div key={i} className={`flex h-[62px] flex-col justify-center gap-2 rounded-xl px-3 ${i > 1 ? "bg-foreground" : "bg-muted"}`}><span className={`h-3.5 w-3/4 rounded-full ${i > 1 ? "bg-background/40" : "bg-border"}`} /><span className={`h-1.5 w-1/2 rounded-full ${i > 1 ? "bg-background/20" : "bg-border"}`} /></div>)}</div></section><section className="rounded-2xl border border-border p-4"><PanelTitle>Share of views</PanelTitle><div className="mx-auto my-5 h-24 w-24 rounded-full border-[14px] border-foreground border-r-muted" /><ProofRows /></section></aside>;
}

function FounderPanel({ you }: { you: MockYou }) {
  return <aside className="space-y-4"><section className="rounded-2xl border border-border p-4"><PanelTitle>Rising fast</PanelTitle><ProofRows /></section><section className="rounded-2xl border border-border p-4"><PanelTitle>Best click rate</PanelTitle><ProofRows /></section><section className="rounded-2xl border border-border p-4"><PanelTitle>Your position</PanelTitle><div className="mt-3 flex items-center gap-2"><StartupLogo url={you.url} name={you.name} size={24} /><p className="min-w-0 truncate text-[13px] font-semibold">{you.name}</p></div><p className="mt-2 text-[11px] text-muted-foreground">Your ranking appears once you go live</p></section></aside>;
}

/** Column titles of the live startup table. */
function TableHead() {
  return <div className="flex items-center border-b border-border pb-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground"><span className="flex-1">Startup</span><span className="text-foreground">Joined ↓</span><span className="ml-9">Impressions</span><span className="ml-6 mr-11">Clicks</span></div>;
}

/** Desktop page at 1120px, mirroring the current Network and Leaderboard pages. */
export function DesktopNetworkMock({ page, you }: { page: MockPage; you: MockYou }) {
  const host = page === "leaderboard" ? "startupbar.co/leaderboard" : "startupbar.co/network";
  return (
    <div className="flex h-full flex-col bg-background font-sans text-foreground">
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border bg-muted px-4 text-[13px] text-muted-foreground">
        <i className="h-2.5 w-2.5 rounded-full bg-foreground/15" /><i className="h-2.5 w-2.5 rounded-full bg-foreground/15" /><i className="h-2.5 w-2.5 rounded-full bg-foreground/15" />
        <span className="ml-3 rounded-md bg-card px-3 py-0.5">{host}</span>
      </div>
      <DesktopHeader page={page} />
      <div className="min-h-0 flex-1 overflow-hidden px-8 pt-5">
        {page === "network" && <div className="-mt-[148px] mb-5 px-4"><CityHero /></div>}
        {page !== "leaderboard" ? (
          <div className="grid grid-cols-[minmax(0,1fr)_280px] gap-6">
            <main className="min-w-0 space-y-4">
              {page === "network" ? <>
                <SectionLabel>Trending — last 24h</SectionLabel>
                <div className="grid grid-cols-3 gap-4">
                  <GridCard you name={you.name} founder="You" cat="Software" desc={you.desc} url={you.url} impressions="1.2K" clicks={42} />
                  <GhostCard /><GhostCard />
                </div>
              </> : <>
                <div className="flex items-center gap-4"><div className="flex-1"><SectionLabel>Startups in network</SectionLabel></div><span className="flex h-10 w-60 items-center gap-2 rounded-full border border-border px-4 text-[14px] text-muted-foreground"><Search className="h-4 w-4" /> Search startups...</span></div>
                <div className="rounded-2xl border border-border px-5 pb-2 pt-4">
                  <TableHead />
                  <GhostRow />
                  <ListRow you name={you.name} founder="You" cat="Software" desc={you.desc} url={you.url} impressions="1.2K" clicks={42} />
                  <GhostRow /><GhostRow /><GhostRow />
                </div>
              </>}
            </main>
            <NetworkProof you={you} />
          </div>
        ) : (
          <div className="grid grid-cols-[210px_minmax(0,1fr)_210px] gap-5">
            <ActivityPanel />
            <main className="min-w-0"><LeaderboardBody you={you} /></main>
            <FounderPanel you={you} />
          </div>
        )}
      </div>
    </div>
  );
}

/** Phone page at 393px. */
export function MobileNetworkMock({ page, you }: { page: MockPage; you: MockYou }) {
  return (
    <div className="flex h-full flex-col bg-background font-sans text-foreground">
      <div className="bg-card"><PhoneStatus /></div>
      <div className="flex h-[60px] shrink-0 items-center justify-between border-b border-border bg-card px-4">
        <Logo small />
        <span className="flex items-center gap-4"><span className="rounded-full bg-foreground px-4 py-2 text-[14px] font-medium text-background">Dashboard</span><Menu className="h-5 w-5" /></span>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden px-4 pt-4">
        {page === "network" && (
          <div className="space-y-5">
            <SectionLabel>Trending — last 24h</SectionLabel>
            <GridCard you name={you.name} founder="You" cat="Software" desc={you.desc} url={you.url} impressions="1.2K" clicks={42} />
            <GhostCard />
          </div>
        )}
        {page === "list" && (
          <div>
            <SectionLabel>Startups in network</SectionLabel>
            <span className="mt-4 flex h-11 items-center gap-2 rounded-full border border-border px-4 text-[15px] text-muted-foreground"><Search className="h-4 w-4" /> Search startups...</span>
            <GhostRow mobile />
            <ListRow mobile you name={you.name} founder="You" cat="Software" desc={you.desc} url={you.url} impressions="" clicks={0} />
            <GhostRow mobile /><GhostRow mobile /><GhostRow mobile /><GhostRow mobile />
          </div>
        )}
        {page === "leaderboard" && <LeaderboardBody you={you} compact />}
      </div>
    </div>
  );
}
