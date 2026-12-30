import { STARTUP_CATEGORIES, matchesStartupCategory } from "@/lib/startup-categories";
import { useWebMCP } from "use-webmcp-tool";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ClientOnly, createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { BannerSlot } from "@/components/BannerAd";
import { BANNER_EVERY_N_ROWS } from "@/lib/banner-ads";
import { Fragment } from "react";
import { AppTag } from "@/components/AppBits";
import { StartupFavicon } from "@/components/StartupFavicon";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getNetworkDashboard, type NetworkDashboardResult } from "@/lib/network-dashboard.functions";
import { ArrowUpRight, ArrowRight, Eye, Globe, Search, Star, X } from "lucide-react";


const StartupCity = lazy(() => import("@/components/StartupCity"));

function NetworkPending() {
  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div className="h-[220px] rounded-[9999px] bg-black/[0.06] animate-pulse" />
        <div>
          <div className="flex items-center gap-3 mb-6">
            <div className="h-2.5 w-28 bg-black/[0.05] rounded-full" />
            <div className="flex-1 h-px bg-black/[0.04]" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-2xl bg-white border border-black/[0.06] p-6 animate-pulse space-y-5">
                <div className="w-11 h-11 rounded-xl bg-black/[0.05]" />
                <div className="space-y-2">
                  <div className="h-3.5 bg-black/[0.05] rounded-full w-1/2" />
                  <div className="h-2.5 bg-black/[0.03] rounded-full w-full" />
                  <div className="h-2.5 bg-black/[0.03] rounded-full w-3/4" />
                </div>
                <div className="h-px bg-black/[0.04]" />
                <div className="h-2.5 bg-black/[0.03] rounded-full w-1/3" />
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="flex items-center gap-3 mb-6">
            <div className="h-2.5 w-24 bg-black/[0.05] rounded-full" />
            <div className="flex-1 h-px bg-black/[0.04]" />
          </div>
          <div className="rounded-2xl bg-white border border-black/[0.06] px-6 py-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 py-3.5 border-b border-black/[0.05] last:border-0 animate-pulse">
                <div className="w-9 h-9 rounded-lg bg-black/[0.05] shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 bg-black/[0.05] rounded-full w-1/3" />
                  <div className="h-2.5 bg-black/[0.03] rounded-full w-2/3" />
                </div>
                <div className="h-2.5 bg-black/[0.03] rounded-full w-12" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

export const Route = createFileRoute("/network")({
  head: () => ({
    meta: [
      { name: "twitter:card", content: "summary" },
      { property: "og:type", content: "website" },
      { title: "Discover new startups from real founders — StartupBar" },
      { name: "description", content: "Browse new startups, apps and tools made by founders on StartupBar. Search by name or category and see which ones are getting visitors today." },
      { property: "og:title", content: "Discover new startups from real founders — StartupBar" },
      { property: "og:description", content: "Browse new startups, apps and tools made by founders on StartupBar." },
      { property: "og:url", content: "https://startupbar.co/network" },
    ],
    links: [{ rel: "canonical", href: "https://startupbar.co/network" }],
  }),
  loader: () => getNetworkDashboard({}),
  pendingMs: 0,
  pendingMinMs: 300,
  pendingComponent: NetworkPending,

  component: NetworkDashboardPage,
});

function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

type Card = NetworkDashboardResult["recentStartups"][0];

function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}

function StartupProfileLink({ slug, children, className }: { slug: string; children: ReactNode; className?: string }) {
  const hydrated = useHydrated();
  const navigate = useNavigate();

  if (!hydrated) {
    return (
      <span aria-disabled="true" className={className}>
        {children}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => navigate({ to: "/startup/$slug", params: { slug } })}
      className={className}
      style={{ appearance: "none", border: 0, padding: 0, cursor: "pointer", font: "inherit" }}
    >
      {children}
    </button>
  );
}


function StartupCard({ s }: { s: Card }) {

  const sponsored = s.sponsored;
  const supporter = s.supporter && !sponsored;
  const profileHref = s.slug ? `/startup/${s.slug}` : undefined;
  const visitHref = `/api/public/widget/click?id=${s.id}&source=dashboard`;
  return (
    <div
      className={[
        "group relative flex flex-col gap-2.5 sm:gap-3 rounded-2xl border p-4 sm:p-5 transition-all duration-300 h-full overflow-hidden sb-lift",
        sponsored
          ? "sb-sponsored border-[oklch(0.72_0.13_75)] hover:shadow-[0_12px_48px_oklch(0.65_0.15_68_/_0.18)]"
          : supporter
            ? "sb-featured-row hover:shadow-[0_12px_48px_oklch(0.65_0.15_68_/_0.16)]"
            : "bg-white border-black/[0.06] hover:border-black/[0.12] hover:shadow-[0_12px_48px_rgba(0,0,0,0.07)]",
      ].join(" ")}
      title={supporter ? "Supporter — funds the network instead of showing the bar" : undefined}
    >
      {profileHref && (
        <StartupProfileLink
          slug={s.slug!}
          className="absolute inset-0 z-0"
        >
          <span className="sr-only">View {s.name} profile</span>
        </StartupProfileLink>
      )}
      <div className="relative z-10 flex-1 min-w-0 pointer-events-none">
        <div className="flex items-start gap-2">
          <div className="relative h-10 w-10 shrink-0">
            <div className={[
            "w-10 h-10 rounded-xl overflow-hidden flex items-center justify-center",
            sponsored ? "bg-black/40 border border-white/[0.15]" : "bg-white border border-black/[0.08]",
          ].join(" ")}>
            <StartupFavicon url={s.website_url} name={s.name} logoUrl={s.logo_url} size={32} />
            </div>
            {sponsored && (
              <span title="Featured startup" aria-label="Featured startup" className="pointer-events-auto absolute -right-1 -top-1 z-20 grid h-4 w-4 place-items-center rounded-full border border-featured-gold/40 bg-featured-surface text-featured-gold">
                <Star className="h-2.5 w-2.5 fill-current" aria-hidden />
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <h3 className={[
                "min-w-0 flex-1 [overflow-wrap:anywhere] text-[15px] font-bold leading-snug",
                sponsored ? "text-white" : "text-black",
              ].join(" ")}>{s.name}</h3>
              {s.app && <AppTag />}
              {supporter && (
                <span className="shrink-0 rounded-full border border-[oklch(0.72_0.13_75_/_0.6)] bg-[oklch(0.9_0.1_85_/_0.5)] px-1.5 py-0.5 text-[10px] font-bold text-[oklch(0.45_0.1_70)] uppercase tracking-wide">Supporter</span>
              )}
            </div>
            <div className="mt-1 min-w-0">
              <FounderChip s={s} sponsored={sponsored} />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <a
              href={visitHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Visit ${s.name} website`}
              title={`Visit ${s.name} website`}
              className={[
                "pointer-events-auto inline-flex h-6 w-6 items-center justify-center rounded-full border transition-colors",
                sponsored
                  ? "border-white/20 bg-white/10 text-white/70 hover:border-white/40 hover:bg-white/20 hover:text-white"
                  : "border-black/10 bg-white text-black/65 hover:border-black/30 hover:text-black",
              ].join(" ")}
            >
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
            </a>
            {s.slug && (
              <StartupProfileLink
                slug={s.slug}
                className={[
                  "pointer-events-auto inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors",
                  sponsored ? "bg-white text-black hover:bg-white/85" : "bg-black text-white hover:bg-black/80",
                ].join(" ")}
              >
                <ArrowRight className="h-4 w-4" strokeWidth={2.25} />
              </StartupProfileLink>
            )}
          </div>
        </div>
        {s.category && <span className={["mt-2 inline-flex max-w-full rounded-md border px-2 py-0.5 text-[12px] font-medium", sponsored ? "border-white/25 bg-white/10 text-white/85" : "border-border bg-muted text-muted-foreground"].join(" ")}>{s.category}</span>}
        <p className={[
          "mt-3 text-[15px] leading-relaxed line-clamp-2 sm:min-h-[2.9em]",
          sponsored ? "text-white/65" : "text-black/65",
        ].join(" ")}>{s.description}</p>
      </div>

      <div className="relative z-10 pointer-events-none">
        <div className={[
          "grid grid-cols-3 rounded-xl divide-x",
          sponsored
            ? "border border-white/[0.12] bg-white/[0.06] divide-white/[0.12]"
            : "border border-black/[0.07] bg-black/[0.015] divide-black/[0.07]",
        ].join(" ")}>
          <div className="flex flex-col items-center gap-0.5 py-2">
            <span className={["text-[11px] uppercase tracking-[0.1em] font-semibold", sponsored ? "text-white/70" : "text-black/55"].join(" ")}>Joined</span>
            <span className={["text-[15px] font-semibold tabular-nums", sponsored ? "text-white/85" : "text-black/70"].join(" ")}>{joinedLabel(s.created_at)}</span>
          </div>
          <div className="flex flex-col items-center gap-0.5 py-2">
            <span className={["text-[11px] uppercase tracking-[0.1em] font-semibold", sponsored ? "text-white/70" : "text-black/55"].join(" ")}>Impressions</span>
            <span className={["text-[15px] font-semibold tabular-nums", sponsored ? "text-white/85" : "text-black/70"].join(" ")}>{fmt(s.impressions)}</span>
          </div>
          <div className="flex flex-col items-center gap-0.5 py-2">
            <span className={["text-[11px] uppercase tracking-[0.1em] font-semibold", sponsored ? "text-white/70" : "text-black/55"].join(" ")}>Clicks</span>
            <span className={["text-[15px] font-semibold tabular-nums", sponsored ? "text-white/85" : "text-black/70"].join(" ")}>{fmt(s.clicks)}</span>
          </div>
        </div>
      </div>

    </div>
  );
}


function daysSince(createdAt: string) {
  const ms = Date.now() - new Date(createdAt).getTime();
  return Math.max(0, Math.floor(ms / (24 * 60 * 60 * 1000)));
}

function joinedLabel(createdAt: string) {
  const d = daysSince(createdAt);
  if (d === 0) return "Today";
  if (d === 1) return "1d ago";
  if (d < 30) return `${d}d ago`;
  const m = Math.floor(d / 30);
  if (m < 12) return `${m}mo ago`;
  return `${Math.floor(m / 12)}y ago`;
}

function FounderChip({ s, sponsored }: { s: Card; sponsored?: boolean }) {
  if (!s.founder_name) return null;
  return (
    <span className="flex w-full min-w-0 items-center gap-1.5">
      <Avatar className="h-[18px] w-[18px]">
        <AvatarImage src={s.founder_avatar_url || undefined} alt="" className="object-cover" />
        <AvatarFallback className="bg-muted text-muted-foreground text-[11px] font-semibold">
          {s.founder_name.trim().charAt(0).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <span className={["text-[13px] font-medium truncate", sponsored ? "text-white/60" : "text-black/65"].join(" ")}>{s.founder_name}</span>
    </span>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col items-end leading-tight">
      <span className="text-[15px] font-semibold text-black tabular-nums">{value}</span>
      <span className="text-[11px] text-black/55 uppercase tracking-[0.1em] font-semibold sm:hidden">{label}</span>
    </div>
  );
}

function StartupRow({ s }: { s: Card }) {
  const visitHref = `/api/public/widget/click?id=${s.id}&source=dashboard`;
  const sponsored = s.sponsored;
  // Supporters get the same highlight as on the grid cards and the leaderboard.
  const supporter = s.supporter && !sponsored;
  return (
    <div
      className={`network-listing group relative py-4 border-b last:border-0 transition-colors duration-150 overflow-hidden ${sponsored || supporter ? "sb-featured-row rounded-xl border-b-0 my-1 px-3 border" : "border-black/[0.05]"}`}
      title={supporter ? "Supporter: funds the network instead of showing the bar" : undefined}
    >
      {s.slug && (
        <StartupProfileLink slug={s.slug} className="absolute inset-0 z-0">
          <span className="sr-only">View {s.name} profile</span>
        </StartupProfileLink>
      )}

      <div className="relative z-10 flex items-start gap-3 sm:gap-4 pointer-events-none">
        <div className="shrink-0 w-9 h-9 rounded-lg overflow-hidden bg-black/[0.03] border border-black/[0.06] flex items-center justify-center">
          <StartupFavicon url={s.website_url} name={s.name} logoUrl={s.logo_url} size={32} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5 sm:gap-x-2.5">
            <span className="min-w-0 text-[17px] font-semibold text-black [overflow-wrap:anywhere]">{s.name}</span>
            {s.app && <AppTag />}
            {sponsored && (
              <span className="shrink-0 rounded-full bg-[oklch(0.65_0.15_68)] px-1.5 py-0.5 text-[10px] font-bold text-white uppercase tracking-wide">Featured</span>
            )}
            {supporter && (
              <span className="shrink-0 rounded-full border border-[oklch(0.72_0.13_75_/_0.6)] bg-[oklch(0.9_0.1_85_/_0.5)] px-1.5 py-0.5 text-[10px] font-bold text-[oklch(0.45_0.1_70)] uppercase tracking-wide">Supporter</span>
            )}
            <a
              href={visitHref}
              target="_blank"
              rel="noopener noreferrer"
              className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-black/10 bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 text-[13px] font-medium text-black/60 hover:text-black hover:border-black/30 transition-colors shrink-0"
            >
              <Globe className="h-3 w-3" strokeWidth={2} />
              <span className="sm:hidden">Visit</span>
              <span className="hidden sm:inline">Visit site</span>
              <ArrowUpRight className="h-2.5 w-2.5" strokeWidth={2.5} />
            </a>
            {s.category && <span className="hidden sm:inline-flex shrink-0 rounded-md border border-border bg-muted px-2 py-0.5 text-[13px] font-medium text-muted-foreground">{s.category}</span>}
          </div>
          {s.category && <span className="sm:hidden mt-1.5 inline-flex rounded-md border border-border bg-muted px-2 py-0.5 text-[13px] font-medium text-muted-foreground">{s.category}</span>}
          <div className="mt-1.5 flex items-center gap-2 min-w-0">
            <FounderChip s={s} />
          </div>



        </div>

        <div className="shrink-0 flex items-center gap-4 sm:gap-6">
          <div className="w-[68px] hidden sm:flex justify-end">
            <Metric value={joinedLabel(s.created_at)} label="Joined" />
          </div>
          <div className="w-[84px] hidden sm:flex justify-end">
            <Metric value={fmt(s.impressions)} label="Impr" />
          </div>
          <div className="w-[56px] hidden sm:flex justify-end">
            <Metric value={fmt(s.clicks)} label="Clicks" />
          </div>
          {s.slug && (
            <StartupProfileLink
              slug={s.slug}
              className="pointer-events-auto inline-flex items-center justify-center h-7 w-7 rounded-full bg-black text-white hover:bg-black/80 transition-colors shrink-0"
            >
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.25} />
            </StartupProfileLink>
          )}
        </div>
      </div>

      <p className="relative z-10 mt-2.5 text-[15px] text-black/70 leading-relaxed pointer-events-none">
        {s.description}
      </p>

      <div className="relative z-10 sm:hidden mt-3 grid grid-cols-3 rounded-xl border border-black/[0.06] bg-black/[0.015] divide-x divide-black/[0.06] pointer-events-none">
        <div className="flex flex-col items-center gap-0.5 py-1.5">
          <span className="text-[11px] uppercase tracking-[0.1em] font-semibold text-black/55">Joined</span>
          <span className="text-[14px] font-semibold text-black/70 tabular-nums">{joinedLabel(s.created_at)}</span>
        </div>
        <div className="flex flex-col items-center gap-0.5 py-1.5">
          <span className="text-[11px] uppercase tracking-[0.1em] font-semibold text-black/55">Impressions</span>
          <span className="text-[14px] font-semibold text-black/70 tabular-nums">{fmt(s.impressions)}</span>
        </div>
        <div className="flex flex-col items-center gap-0.5 py-1.5">
          <span className="text-[11px] uppercase tracking-[0.1em] font-semibold text-black/55">Clicks</span>
          <span className="text-[14px] font-semibold text-black/70 tabular-nums">{fmt(s.clicks)}</span>
        </div>
      </div>

    </div>
  );
}


function SectionLabel({ title, count }: { title: string; count?: number }) {
  return (
    <div className="flex items-center gap-3 mb-6">
      <h2 className="text-[13px] font-semibold text-black/55 uppercase tracking-[0.12em] shrink-0">{title}</h2>
      {count !== undefined && (
        <span className="text-[13px] text-black/55 font-medium">{count}</span>
      )}
      <div className="flex-1 h-px bg-black/[0.05]" />
    </div>
  );
}

function HorizontalCardRail({ items }: { items: Card[] }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollerRef.current) scrollerRef.current.scrollLeft = 0;
  }, [items]);
  return (
    <div className="relative">
      <div
        ref={scrollerRef}
        className="sb-rail flex items-stretch gap-4 overflow-x-auto snap-x pb-3"
      >
        {items.map((s) => (
          <div
            key={s.id}
            className="snap-start shrink-0 w-[280px] sm:w-[calc((100%-2rem)/3)]"
          >
            <StartupCard s={s} />
          </div>
        ))}

      </div>
    </div>
  );
}

type SortKey = "joined" | "impressions" | "clicks";
type SortDir = "asc" | "desc";
type FeaturedFilter = "all" | "featured";

const SORT_COLUMNS: { key: SortKey; label: string; hint: string; width: string }[] = [
  { key: "joined", label: "Joined", hint: "How long ago this startup joined the network.", width: "w-[68px]" },
  { key: "impressions", label: "Impressions", hint: "Total times this startup has been shown across the network.", width: "w-[84px]" },
  { key: "clicks", label: "Clicks", hint: "Total clicks this startup has received from the network.", width: "w-[56px]" },
];

function SortHeader({
  col,
  active,
  dir,
  onClick,
}: {
  col: (typeof SORT_COLUMNS)[number];
  active: boolean;
  dir: SortDir;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={col.hint}
      className={`${col.width} flex items-center justify-end gap-1 text-[12px] uppercase tracking-[0.1em] font-semibold transition-colors ${
        active ? "text-black" : "text-black/55 hover:text-black/60"
      }`}
    >
      <span className="truncate">{col.label}</span>
      {active && (
        <ArrowRight
          className={`h-2.5 w-2.5 shrink-0 ${dir === "desc" ? "rotate-90" : "-rotate-90"}`}
          strokeWidth={3}
        />
      )}
    </button>
  );
}

function NetworkDashboardPage() {
  const data = Route.useLoaderData() as NetworkDashboardResult;
  const stats = data?.stats;
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("joined");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [featuredFilter, setFeaturedFilter] = useState<FeaturedFilter>("all");

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  const allStartups = data.recentStartups;
  const q = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    let base = q
      ? allStartups.filter((s) =>
          `${s.name} ${s.description} ${s.website_url} ${s.category ?? ""}`.toLowerCase().includes(q),
        )
      : allStartups;

    base = base.filter((s) => matchesStartupCategory(s.category, categoryFilter));

    if (featuredFilter === "featured") {
      base = base.filter((s) => s.sponsored);
    }

    const sorted = [...base];
    const sign = sortDir === "desc" ? 1 : -1;
    sorted.sort((a, b) => {
      switch (sortKey) {
        case "impressions":
          return sign * ((b.impressions ?? 0) - (a.impressions ?? 0));
        case "clicks":
          return sign * ((b.clicks ?? 0) - (a.clicks ?? 0));
        default:
          // "desc" on Joined = newest first
          return sign * (new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      }
    });
    return sorted;
  }, [allStartups, q, sortKey, sortDir, featuredFilter, categoryFilter]);

  useWebMCP({
    name: "read_network_listings",
    description: "Read startups currently shown in the directory, respecting search, category and featured filters.",
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: () => runWebMCPTool("read_network_listings", () => filtered.length ? filtered.map(s => `${s.id}: ${s.name} — ${s.description}; ${s.website_url}`).join("\n") : "No startups shown."),
  });


  const trending = (() => {
    const active = allStartups.filter(
      (s) => (s.clicks_24h ?? 0) > 0 || (s.impressions_24h ?? 0) > 0,
    );
    const sorted = [...active].sort(
      (a, b) =>
        (b.clicks_24h ?? 0) - (a.clicks_24h ?? 0) ||
        (b.impressions_24h ?? 0) - (a.impressions_24h ?? 0),
    );
    return sorted.slice(0, 3);
  })();

  const newThisWeek = data.newThisWeek;

  return (
    <DashboardLayout fullWidth>
      <div className="network-page space-y-10 px-4 py-6 sm:px-6 sm:py-8 xl:px-10">
        <h1 className="sr-only">Discover new startups from real founders</h1>
        {data.recentStartups.length > 0 && (
          <div className="mx-auto max-w-6xl">
            <ClientOnly fallback={<div className="city-loading" />}><Suspense fallback={<div className="city-loading" />}><StartupCity startups={data.recentStartups} stats={data.stats} /></Suspense></ClientOnly>
          </div>
        )}

        <div className="mx-auto grid max-w-[1720px] gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8 2xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-10">

        {trending.length > 1 && (
          <div>
            <SectionLabel title="Trending — last 24h" />
            <div className="sm:hidden">
              <HorizontalCardRail items={trending} />
            </div>
            <div className="hidden sm:grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-3">
              {trending.map((s) => <StartupCard key={s.id} s={s} />)}
            </div>
          </div>
        )}


        {data.newThisWeek.length > 0 && (
          <div>
            <SectionLabel title="New This Week" count={data.newThisWeek.length} />
            <HorizontalCardRail items={newThisWeek} />
          </div>
        )}

        <div>
          <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <h2 className="text-[13px] font-semibold text-black/55 uppercase tracking-[0.12em] shrink-0">Startups in Network</h2>
              <span className="text-[13px] text-black/55 font-medium">{allStartups.length}</span>
              <div className="hidden sm:block flex-1 h-px bg-black/[0.05]" />
            </div>
            <div className="relative shrink-0 w-full sm:w-[280px] sm:ml-auto">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-black/55" strokeWidth={2} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search startups…"
                className="w-full h-9 pl-9 pr-8 rounded-full border border-black/10 bg-white text-[15px] text-black placeholder:text-black/55 focus:outline-none focus:border-black/30 transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center h-5 w-5 rounded-full text-black/65 hover:text-black hover:bg-black/[0.06] transition-colors"
                >
                  <X className="h-3 w-3" strokeWidth={2.5} />
                </button>
              )}
            </div>
          </div>

          <div className="mb-4 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
            <span className="text-xs font-medium text-muted-foreground">Category</span>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger aria-label="Filter by category" className="w-full bg-card shadow-none sm:w-56"><SelectValue placeholder="All categories" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {STARTUP_CATEGORIES.map((category) => <SelectItem key={category} value={category}>{category} ({allStartups.filter((s) => s.category === category).length})</SelectItem>)}
                <SelectItem value="uncategorized">Not categorized ({allStartups.filter((s) => !s.category).length})</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Sort & filter controls (all viewports) */}
          <div className="mb-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
            <div className="min-w-0 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
              <span className="text-[12px] uppercase tracking-[0.1em] font-semibold text-black/55">Sort</span>
              <select
                value={`${sortKey}:${sortDir}`}
                onChange={(e) => {
                  const [k, d] = e.target.value.split(":") as [SortKey, SortDir];
                  setSortKey(k);
                  setSortDir(d);
                }}
                className="h-9 w-full sm:h-8 sm:w-auto rounded-full border border-black/10 bg-white px-3 text-[14px] text-black focus:outline-none focus:border-black/30"
              >
                <option value="joined:desc">Newest first</option>
                <option value="joined:asc">Oldest first</option>
                <option value="impressions:desc">Most impressions</option>
                <option value="impressions:asc">Fewest impressions</option>
                <option value="clicks:desc">Most clicks</option>
                <option value="clicks:asc">Fewest clicks</option>
              </select>
            </div>

            <div className="min-w-0 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
              <span className="text-[12px] uppercase tracking-[0.1em] font-semibold text-black/55">Filter</span>
              <select
                value={featuredFilter}
                onChange={(e) => setFeaturedFilter(e.target.value as FeaturedFilter)}
                className="h-9 w-full sm:h-8 sm:w-auto rounded-full border border-black/10 bg-white px-3 text-[14px] text-black focus:outline-none focus:border-black/30"
              >
                <option value="all">All startups</option>
                <option value="featured">Featured only</option>
              </select>
            </div>
          </div>


          {filtered.length > 0 ? (
            <div className="rounded-2xl bg-white border border-black/[0.06] px-4 sm:px-6 py-2">
              {/* Column headers (desktop) */}
              <div className="hidden sm:flex items-center gap-4 pt-3 pb-2.5 border-b border-black/[0.06]">
                <div className="flex-1 min-w-0 flex items-baseline gap-2">
                  <span className="text-[12px] uppercase tracking-[0.1em] font-semibold text-black/55">Startup</span>
                  <span className="text-[13px] text-black/55 truncate">
                    Showing {filtered.length} of {allStartups.length} · sorted by{" "}
                    {SORT_COLUMNS.find((c) => c.key === sortKey)?.label.toLowerCase()}{" "}
                    {sortKey === "joined"
                      ? sortDir === "desc" ? "(newest first)" : "(oldest first)"
                      : sortDir === "desc" ? "(high to low)" : "(low to high)"}
                  </span>
                </div>

                <div className="shrink-0 flex items-center gap-4 sm:gap-6">
                  {SORT_COLUMNS.map((col) => (
                    <SortHeader
                      key={col.key}
                      col={col}
                      active={sortKey === col.key}
                      dir={sortDir}
                      onClick={() => toggleSort(col.key)}
                    />
                  ))}
                  <span className="h-7 w-7 shrink-0" aria-hidden="true" />
                </div>
              </div>
              {filtered.map((s, i) => (
                <Fragment key={s.id}>
                  {i > 0 && i % BANNER_EVERY_N_ROWS === 0 ? <BannerSlot slot={i / BANNER_EVERY_N_ROWS - 1} className="px-3 py-3" /> : null}
                  <StartupRow s={s} />
                </Fragment>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-black/[0.06] px-6 py-16 text-center">
              <p className="text-sm text-black/60 font-medium">
                {categoryFilter !== "all" && !query ? "No startups in this category yet" : featuredFilter === "featured" && !query
                  ? "No featured startups right now"
                  : `No startups match "${query}"`}
              </p>
              <p className="mt-1.5 text-[15px] text-black/55">
                {featuredFilter === "featured" && !query
                  ? "Check back soon or browse the full network."
                  : "Try a shorter word, or browse the full network."}
              </p>
              <button
                type="button"
                onClick={() => { setQuery(""); setSortKey("joined"); setSortDir("desc"); setFeaturedFilter("all"); setCategoryFilter("all"); }}

                className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-2 text-[15px] font-medium text-white hover:bg-black/85 transition-colors"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                Clear filters
              </button>
            </div>
          )}
        </div>
        </div>
        <ProofPanel startups={allStartups} milestones={data.milestones} totalClicks={stats?.totalClicks ?? 0} totalImpressions={stats?.totalImpressions ?? 0} />
        </div>
      </div>
    </DashboardLayout>
  );
}


type ProofStartup = NetworkDashboardResult["recentStartups"][number];

const CLICK_MILESTONES = [1000, 500, 250, 100, 50];
const NETWORK_GOALS = [1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 5000000];

function ProofPanel({ startups, milestones, totalClicks, totalImpressions }: { startups: ProofStartup[]; milestones: NetworkDashboardResult["milestones"]; totalClicks: number; totalImpressions: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = window.setInterval(() => { if (document.visibilityState === "visible") router.invalidate(); }, 60000);
    return () => window.clearInterval(id);
  }, [router]);
  const clicks24 = startups.reduce((n, s) => n + (s.clicks_24h ?? 0), 0);
  const impr24 = startups.reduce((n, s) => n + (s.impressions_24h ?? 0), 0);
  const active24 = startups.filter((s) => (s.impressions_24h ?? 0) > 0).length;
  const feed = (milestones ?? []).flatMap(f => {
    const s = startups.find(s => s.id === f.startupId);
    return s ? [{ ...f, s }] : [];
  });
  const joined = [...startups].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, 4);
  const goal = NETWORK_GOALS.find((g) => g > totalClicks) ?? totalClicks;
  const pct = goal ? Math.min(100, (totalClicks / goal) * 100) : 100;
  const reached = [...NETWORK_GOALS].reverse().find((g) => g <= totalClicks);
  return (
    <aside className="nw-proof min-w-0" aria-label="Network activity">
      <div className="nw-card nw-dark">
        <div className="flex items-center justify-between">
          <span className="nw-eyebrow">Last 24 hours</span>
          <span className="nw-live"><i />Live</span>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div><p className="nw-big">{fmt(clicks24)}</p><p className="nw-sub">clicks sent</p></div>
          <div><p className="nw-big">{fmt(impr24)}</p><p className="nw-sub">views</p></div>
          <div><p className="nw-big">{active24}</p><p className="nw-sub">sites active</p></div>
        </div>
      </div>

      <div className="nw-card">
        <span className="nw-eyebrow">Network milestone</span>
        <p className="mt-3 text-2xl font-semibold tabular-nums">{fmt(totalClicks)} <span className="text-sm font-medium text-muted-foreground">clicks sent</span></p>
        {reached ? <p className="mt-1 text-xs text-muted-foreground">Passed {fmt(reached)} clicks between founders ✓</p> : null}
        <div className="nw-track mt-4"><span style={{ width: `${pct}%` }} /></div>
        <div className="mt-2 flex justify-between text-[13px] text-muted-foreground tabular-nums"><span>{Math.round(pct)}%</span><span>Next: {fmt(goal)}</span></div>
        <p className="mt-3 text-[13px] text-muted-foreground">{fmt(totalImpressions)} total views across member sites</p>
      </div>

        <div className="nw-card nw-milestones">
          <div className="flex items-center justify-between">
            <span className="nw-eyebrow">Founder milestones</span>
            <span className="nw-live-dark"><i />Live</span>
          </div>
          <p className="mt-2 text-[13px] text-muted-foreground">Last 7 days · UTC</p>
          <ul className="nw-milestone-list mt-3 space-y-0.5" aria-label="Founder milestones from the last 7 days" tabIndex={0}>
            {feed.map((f, i) => (
              <li key={f.key} style={{ animationDelay: `${i * 50}ms` }} className="nw-row-wrap">
                <ProofLink slug={f.s.slug} supporter={f.s.supporter}>
                  <StartupFavicon url={f.s.website_url} name={f.s.name} logoUrl={f.s.logo_url} size={28} />
                  <div className="min-w-0 flex-1">
                    {f.s.supporter
                      ? <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-medium">{f.s.name}<span className="nw-supporter-tag">Supporter</span></p>
                      : <p className="truncate text-[15px] font-medium">{f.s.name}</p>}
                    <p className="truncate text-[13px] text-muted-foreground">{f.text}</p>
                  </div>
                  <span className={f.fresh ? "nw-badge" : "text-[13px] text-muted-foreground tabular-nums"}>{f.when}</span>
                </ProofLink>
              </li>
            ))}
            {feed.length === 0 && <li className="py-4 text-sm text-muted-foreground">No new milestones in the last 7 days.</li>}
          </ul>
        </div>

      <div className="nw-card">
        <span className="nw-eyebrow">Recently joined</span>
        <ul className="mt-3 space-y-1">
          {joined.map((s, i) => (
            <li key={s.id} className="nw-row-wrap" style={{ animationDelay: `${i * 80}ms` }}>
              <ProofLink slug={s.slug} supporter={s.supporter}>
                <StartupFavicon url={s.website_url} name={s.name} logoUrl={s.logo_url} size={28} />
                <p className="min-w-0 flex-1 truncate text-[15px] font-medium">{s.name}</p>
                <span className="text-[13px] text-muted-foreground tabular-nums">{joinedLabel(s.created_at)}{s.supporter && <span className="nw-supporter-tag ml-1.5">Supporter</span>}</span>
              </ProofLink>
            </li>
          ))}
        </ul>
        <a href="/apply" className="nw-cta mt-4">Add your startup free <ArrowRight className="h-3.5 w-3.5" /></a>
      </div>
    </aside>
  );
}

function ProofLink({ slug, supporter, children }: { slug: string | null; supporter: boolean; children: ReactNode }) {
  const row = supporter ? "nw-row nw-row-supporter" : "nw-row";
  if (!slug) return <div className={row}>{children}</div>;
  return <Link to="/startup/$slug" params={{ slug }} className={`${row} nw-row-link`}>{children}</Link>;
}

