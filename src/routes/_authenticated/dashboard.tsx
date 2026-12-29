import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Copy, Check, ArrowRight, ArrowUpRight, ChevronDown, Plus } from "lucide-react";
import { toast } from "sonner";
import { DashboardLayout } from "@/components/DashboardLayout";
import { BoostClicksButton } from "@/components/BoostClicksDialog";
import { StartupFavicon } from "@/components/StartupFavicon";
import { LiveVisitorMap } from "@/components/LiveVisitorMap";
import { SignupTrackingPanel } from "@/components/SignupTrackingPanel";
import { rejectReasonText } from "@/lib/reject-reasons";
import { isAppOnly } from "@/lib/app-links";
import { SupporterNewsletter } from "@/components/SupporterNewsletter";
import { StartupLogo } from "@/components/apply/StartupLogo";
import { PerformancePanel, type RangeKey } from "@/components/dashboard/PerformancePanel";
import { ActivityCard } from "@/components/dashboard/NetworkActivity";
import { ScriptCard } from "@/components/dashboard/ScriptCard";
import { ApplicationCard } from "@/components/dashboard/ApplicationCard";
import { barSeenRecently } from "@/lib/bar-seen";
import { IDLE_CHECK, barIsLive, runInstallCheck, type InstallCheck } from "@/lib/install-check";
import { installSnippet } from "@/lib/install-snippet";

function DashboardPending() {
  return (
    <DashboardLayout>
      <div className="dbx dbx-pending" role="status" aria-label="Loading your dashboard">
        <div className="dbx-head"><i style={{ width: 64, height: 64 }} /><i style={{ width: 240, height: 40 }} /></div>
        <div className="dbx-perf"><i style={{ height: 34, width: 180 }} /><i style={{ height: 380 }} /></div>
        <i style={{ height: 190 }} />
        <i style={{ height: 420 }} />
      </div>
    </DashboardLayout>
  );
}

interface ClickSite { id: string; name: string; website_url: string; clicks: number }

/** The member sites that sent this startup the most clicks. */
async function loadClickSites(startupId: string): Promise<ClickSite[]> {
  const { data: rows } = await supabase
    .from("clicks")
    .select("host_startup_id")
    .eq("shown_startup_id", startupId)
    .not("host_startup_id", "is", null)
    .limit(2000);

  const counts = new Map<string, number>();
  for (const row of rows ?? []) {
    if (row.host_startup_id) counts.set(row.host_startup_id, (counts.get(row.host_startup_id) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  if (top.length === 0) return [];

  const { data: startups } = await supabase.from("startups").select("id, name, website_url").in("id", top.map(([id]) => id));
  return top.flatMap(([id, clicks]) => {
    const site = (startups ?? []).find((x) => x.id === id);
    return site ? [{ id, name: site.name, website_url: site.website_url, clicks }] : [];
  });
}

async function loadDashboardData(startupId: string) {
  const [summaryR, shownR, hostsR, clickSites] = await Promise.all([
    supabase.rpc("public_startup_dashboard_summary", { _startup_id: startupId }),
    supabase.rpc("dashboard_host_shown_7d" as never, { _host: startupId } as never),
    supabase.rpc("dashboard_startup_hosts_7d" as never, { _startup: startupId } as never),
    loadClickSites(startupId),
  ]);

  const row = (summaryR.data ?? [])[0] ?? {
    impressions: 0,
    clicks: 0,
    rank: 1,
    daily_impressions: [0, 0, 0, 0, 0, 0, 0],
  };

  return {
    stats: { impressions: row.impressions, clicks: row.clicks },
    chartData: row.daily_impressions,
    rank: row.rank,
    recentShown: ((shownR.data as unknown as RecentShown[] | null) ?? []),
    recentHosts: ((hostsR.data as unknown as RecentHost[] | null) ?? []),
    clickSites,
  };
}

/** A member that was actually displayed by this startup's own bar. */
interface RecentShown {
  startup_id: string;
  name: string;
  description: string;
  website_url: string;
  logo_url: string | null;
  appearance_count: number;
  last_shown_at: string;
}

/** A site where this startup's own listing was displayed. */
interface RecentHost {
  host_id: string;
  name: string;
  slug: string | null;
  website_url: string;
  logo_url: string | null;
  appearance_count: number;
  last_shown_at: string;
}

const byCount = <T extends { appearance_count: number }>(rows: T[]) => [...rows].sort((a, b) => b.appearance_count - a.appearance_count);

/** "2 min ago" style label for the recent-activity lists. */
function timeAgo(iso: string): string {
  const secs = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (secs < 60) return "just now";
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}


// Visits to the startup's public page on startupbar.co (/startup/<slug>).
// Counted server-side so the raw impressions table stays closed to readers.
async function loadProfileViews(startupId: string, since: Date | null) {
  const { data, error } = await supabase.rpc("public_startup_profile_views" as never, {
    _startup_id: startupId,
    _since: since ? since.toISOString() : null,
  } as never);
  if (error) throw error; // A failed count is not zero views.
  return typeof data === "number" ? data : Number(data ?? 0) || 0;
}

// Windowed totals + chart buckets now come from trigger-maintained rollups,
// so the dashboard no longer scans the raw impressions/clicks tables.
async function loadRangeData(startupId: string, range: RangeKey) {
  const { data } = await supabase.rpc("public_startup_range_data", {
    _startup_id: startupId,
    _range: range,
  });
  const row = (data ?? [])[0] ?? {
    impressions: 0,
    clicks: 0,
    chart_data: [],
    labels: [],
  };
  return {
    stats: { impressions: row.impressions, clicks: row.clicks },
    chartData: row.chart_data,
    labels: row.labels,
  };
}

export const Route = createFileRoute("/_authenticated/dashboard")({
  // ?startup=<id> opens one of several startups, e.g. from an email.
  validateSearch: (search: Record<string, unknown>): { startup?: string } => (typeof search.startup === "string" ? { startup: search.startup } : {}),
  head: () => ({ meta: [
    { title: "Dashboard — StartupBar" },
    { name: "description", content: "View your startup traffic, visitors, and network performance on StartupBar." },
    { property: "og:title", content: "Dashboard — StartupBar" },
    { property: "og:description", content: "View your startup traffic, visitors, and network performance on StartupBar." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  loaderDeps: ({ search }) => ({ startup: search.startup }),
  loader: async ({ deps }) => {
    const { data: u } = await supabase.auth.getUser();
    const userName = u.user?.user_metadata?.full_name?.split(" ")[0] ?? "";

    // Owners read their own full rows (widget health, rejection reason) through
    // a security-definer function — those columns are no longer granted to the
    // authenticated role directly, so strangers can't read them off approved rows.
    const { data: rows } = await supabase.rpc("get_my_startups" as never);
    const allStartups = (rows as unknown as Startup[] | null) ?? [];

    const startup = allStartups.find((s) => s.id === deps.startup) ?? allStartups[0] ?? null;

    if (!startup) {
      return {
        userName, allStartups, startup: null,
        stats: { impressions: 0, clicks: 0 },
        chartData: [0, 0, 0, 0, 0, 0, 0],
        rank: null as number | null,
        recentShown: [] as RecentShown[],
        recentHosts: [] as RecentHost[],
        clickSites: [] as ClickSite[],
      };
    }

    const extra = await loadDashboardData(startup.id);
    return { userName, allStartups, startup, ...extra };
  },

  pendingComponent: DashboardPending,
  component: DashboardPage,
});

interface Startup {
  id: string;
  name: string;
  slug?: string | null;
  founder_quote?: string | null;
  website_url: string;
  description: string;
  status: "pending" | "approved" | "rejected";
  rejection_reason?: string | null;
  logo_url?: string | null;
  widget_last_heartbeat_at?: string | null;
  widget_placement?: string | null;
  widget_last_page_url?: string | null;
  membership_mode?: string | null;
  supporter_until?: string | null;
  supporter_cancel_at_period_end?: boolean | null;
  tracking_last_seen_at?: string | null;
}

const STATUS_LABEL = { pending: "In review", approved: "Live", rejected: "Not approved" } as const;

function rollingLabels(): string[] {
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const today = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - (6 - i));
    return dayNames[d.getUTCDay()];
  });
}

function DashboardPage() {
  const loaderData = Route.useLoaderData();
  const [allStartups, setAllStartups] = useState<Startup[]>(loaderData.allStartups);
  const [startup, setStartup] = useState<Startup | null>(loaderData.startup);
  const [stats, setStats] = useState<{ impressions: number; clicks: number }>(loaderData.stats);
  const [profileViews, setProfileViews] = useState<number | null | "failed">(null);
  const [recentShown, setRecentShown] = useState<RecentShown[]>(loaderData.recentShown ?? []);
  const [recentHosts, setRecentHosts] = useState<RecentHost[]>(loaderData.recentHosts ?? []);
  const [copied, setCopied] = useState(false);
  const [userName] = useState(loaderData.userName);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<{ name: string; url: string; desc: string } | null>(null);

  useEffect(() => {
    if (startup) return;
    try {
      const raw = sessionStorage.getItem("startupbar:apply-draft");
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.name || parsed?.url) {
        setDraft({ name: parsed.name ?? "", url: parsed.url ?? "", desc: parsed.desc ?? "" });
      }
    } catch { /* ignore */ }
  }, [startup]);

  useEffect(() => {
    if (!switcherOpen) return;
    function handleClickOutside(e: MouseEvent) {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [switcherOpen]);
  const [check, setCheck] = useState<InstallCheck>(IDLE_CHECK);
  const installStatus = check.status === "checking" ? "checking"
    : check.status === "idle" || check.status === "error" ? "unknown"
    : check.status === "not-found" || check.status === "commented" ? "disconnected" : "live";
  const [chartData, setChartData] = useState<number[]>(loaderData.chartData);
  const [chartLabels, setChartLabels] = useState<string[]>(() => rollingLabels());
  const [range, setRange] = useState<RangeKey>("all");
  const [rangeLoading, setRangeLoading] = useState(false);
  const [rank, setRank] = useState<number | null>(loaderData.rank);
  const [clickSites, setClickSites] = useState<ClickSite[]>(loaderData.clickSites ?? []);
  const [liveTicker, setLiveTicker] = useState<{ country: string; device: string; ts: number } | null>(null);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    if (!startup) return;
    let cancelled = false;

    setRangeLoading(true);
    setProfileViews(null);

    const since = (() => {
      if (range === "all") return null;
      const d = new Date();
      if (range === "24h") d.setTime(d.getTime() - 24 * 3600 * 1000);
      else { d.setDate(d.getDate() - (range === "7d" ? 6 : 29)); d.setHours(0, 0, 0, 0); }
      return d;
    })();

    loadProfileViews(startup.id, since)
      .then((n) => { if (!cancelled) setProfileViews(n); })
      .catch(() => { if (!cancelled) setProfileViews("failed"); });

    loadRangeData(startup.id, range)
      .then((r) => {
        if (cancelled) return;
        setStats(r.stats);
        setChartData(r.chartData);
        setChartLabels(r.labels);
      })
      .finally(() => { if (!cancelled) setRangeLoading(false); });
    return () => { cancelled = true; };
  }, [range, startup?.id]);


  useEffect(() => {
    if (startup) checkInstall(startup, true);

    let userId: string | null = null;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    supabase.auth.getUser().then(({ data: u }) => {
      if (!u.user) return;
      userId = u.user.id;
      channel = supabase
        .channel(`dashboard-startup:${userId}:${crypto.randomUUID()}`)
        .on("postgres_changes", {
          event: "*",
          schema: "public",
          table: "startups",
          filter: `user_id=eq.${userId}`,
        }, (payload) => {
          // Events arrive for every startup this user owns, so only touch the one that changed.
          if (payload.eventType === "DELETE") {
            const goneId = (payload.old as { id?: string }).id;
            setAllStartups((prev) => prev.filter((s) => s.id !== goneId));
            setStartup((prev) => (prev?.id === goneId ? null : prev));
          } else if (payload.eventType === "UPDATE") {
            const next = payload.new as Startup;
            setAllStartups((prev) => prev.map((s) => (s.id === next.id ? { ...s, ...next } : s)));
            setStartup((prev) => (prev?.id === next.id ? { ...prev, ...next } : prev));
          }
        })
        .subscribe();
    });

    const onDeleted = () => {
      setAllStartups([]);
      setStartup(null);
      setStats({ impressions: 0, clicks: 0 });
      setRecentShown([]);
      setRecentHosts([]);
    };
    window.addEventListener("startup-deleted", onDeleted);

    return () => {
      if (channel) supabase.removeChannel(channel);
      window.removeEventListener("startup-deleted", onDeleted);
    };
  }, []);

  useEffect(() => {
    if (!startup) {
      setIsLive(false);
      return;
    }

    const channel = supabase
      .channel(`dashboard-live:${startup.id}:${crypto.randomUUID()}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "impressions",
        filter: `shown_startup_id=eq.${startup.id}`,
      }, (payload) => {
        const row = payload.new as { country: string | null; device: string | null };
        const country = row.country ?? "Unknown";
        const device = row.device ?? "unknown";

        setLiveTicker({ country, device, ts: Date.now() });

        setStats((prev) => ({ ...prev, impressions: prev.impressions + 1 }));
      })
      .subscribe((status) => setIsLive(status === "SUBSCRIBED"));

    return () => {
      supabase.removeChannel(channel);
      setIsLive(false);
    };
  }, [startup?.id]);

  useEffect(() => {
    if (!liveTicker) return;
    const t = setTimeout(() => setLiveTicker(null), 4000);
    return () => clearTimeout(t);
  }, [liveTicker]);

  const checkFor = useRef("");
  async function checkInstall(s: Startup, quiet = false) {
    const supporter = s.membership_mode === "supporter";
    checkFor.current = s.id;
    setCheck({ status: "checking", message: "" });
    const result = await runInstallCheck(s.website_url, { startupId: s.id, supporter, page: s.widget_last_page_url });
    if (checkFor.current !== s.id) return; // Switched to another startup meanwhile.
    // On opening the page, an applicant who has not added the bar yet already sees the next step.
    setCheck(quiet && s.status === "pending" && result.status === "not-found" ? IDLE_CHECK : result);

    // Our check can see the bar before its first visitor does. Let the review start.
    if (s.status === "pending" && !supporter && barIsLive(result.status)) {
      supabase.functions.invoke("send-email", { body: { type: "bar-found", data: { startupId: s.id } } }).catch(() => {});
    }

    // Supporters unlock their map from the tracking beacon. Re-read the row so
    // a freshly pasted snippet lifts the lock straight away.
    if (supporter && barIsLive(result.status)) {
      const { data: fresh } = await supabase.from("startups").select("tracking_last_seen_at").eq("id", s.id).maybeSingle();
      if (fresh?.tracking_last_seen_at) {
        setStartup((prev) => (prev?.id === s.id ? { ...prev, tracking_last_seen_at: fresh.tracking_last_seen_at } : prev));
      }
    }
  }


  async function switchStartup(s: Startup) {
    setSwitcherOpen(false);
    setStartup(s);
    setStats({ impressions: 0, clicks: 0 });
    setRecentShown([]);
    setRecentHosts([]);
    setChartData(chartData.map(() => 0));
    setClickSites([]);
    checkInstall(s, true);
    const extra = await loadDashboardData(s.id);
    // The range effect owns stats + chart for every window — don't clobber it here.

    setRank(extra.rank);
    setRecentShown(extra.recentShown);
    setRecentHosts(extra.recentHosts);
    setClickSites(extra.clickSites);
  }

  const isSupporter = startup?.membership_mode === "supporter";
  // An app has no site for the bar or the analytics code.
  const appOnly = isAppOnly(startup?.website_url);
  const isPending = startup?.status === "pending";
  // An applicant's bar counts once the running bar reported in, or our own check saw it.
  const barFound = barIsLive(check.status) || barSeenRecently(startup?.widget_last_heartbeat_at, Date.now());
  const waitingForBar = isPending && !isSupporter && !appOnly && !barFound;

  // While we wait, look for the bar's first report so the page moves on by itself.
  useEffect(() => {
    if (!waitingForBar || !startup) return;
    const id = startup.id;
    const timer = window.setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const { data } = await supabase.rpc("get_my_startups" as never);
      const fresh = (data as unknown as Startup[] | null)?.find((s) => s.id === id);
      if (fresh) setStartup((prev) => (prev?.id === id ? { ...prev, ...fresh } : prev));
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [waitingForBar, startup?.id]);
  const snippet = startup ? installSnippet(startup.id, isSupporter) : "";

  // Approved widget-mode listings only start collecting data once the script
  // is on their site. Until then every number is a truthful zero — say why.
  const needsInstall =
    !!startup && startup.status === "approved" && !isSupporter && !appOnly && installStatus === "disconnected";
  const mapLocked =
    needsInstall ||
    (isSupporter && !startup?.tracking_last_seen_at && installStatus !== "live");


  function copy() {
    navigator.clipboard.writeText(snippet);
    setCopied(true);
    toast.success("Copied!");
    setTimeout(() => setCopied(false), 1500);
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <DashboardLayout>
      <div>
        {!startup ? (
          <div className="mx-auto max-w-2xl py-10 sm:py-16">
            <span className="text-[11px] font-semibold uppercase tracking-[0.25em] text-black/35">
              {draft ? "Draft saved" : "Welcome"}
            </span>
            <h1 className="mt-3 text-3xl font-medium leading-tight tracking-tight sm:text-4xl" style={{ fontFamily: "var(--font-display)" }}>
              {draft ? "Pick up where you left off." : "You're one step away from free traffic."}
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-black/45">
              {draft
                ? "We saved your application. Finish submitting it to start exchanging traffic with founders across the network."
                : "Submit your startup to get featured on other founders' sites — and show one of theirs on yours. Reviewed within 24 hours."}
            </p>

            {draft && (
              <div className="mt-6 flex items-center gap-3 rounded-xl border border-black/10 bg-white px-5 py-4">
                {draft.url && <StartupFavicon url={draft.url} name={draft.name || "Startup"} size={24} className="rounded-sm" />}
                <div className="min-w-0">
                  <p className="font-medium text-black">{draft.name || "Untitled"}</p>
                  {draft.url && <p className="truncate text-xs text-black/40">{draft.url}</p>}
                </div>
              </div>
            )}

            <Link
              to="/apply"
              className="group mt-6 inline-flex items-center gap-2 rounded-lg bg-black px-5 py-3 text-sm font-medium text-white hover:bg-black/80 transition-all"
            >
              {draft ? "Resume application" : "Apply your startup"}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>

            <div className="mt-8 flex items-center gap-3 text-[12px] text-black/40">
              <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-500" /> Sign up</span>
              <span className="text-black/15">—</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-black"><span className="h-1.5 w-1.5 rounded-full bg-black" /> Submit startup</span>
              <span className="text-black/15">—</span>
              <span className="text-black/35">Get approved & live</span>
            </div>

            <div className="mt-10 space-y-3 border-t border-black/8 pt-8">
              {[
                "Your bar shows on sites across the network within 24h of approval.",
                "In return, you show one other startup on your site — fully automatic.",
                "Free forever. Cancel anytime by removing the script tag.",
              ].map((t) => (
                <div key={t} className="flex items-start gap-3">
                  <div className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                  <p className="text-[13px] leading-relaxed text-black/50">{t}</p>
                </div>
              ))}
            </div>

            <Link to="/leaderboard" className="mt-8 inline-flex items-center gap-1.5 text-xs text-black/35 hover:text-black transition-colors">
              See who's already in the network →
            </Link>
          </div>
        ) : (
          <div className="dbx">
            <header className="dbx-head">
              <StartupLogo url={startup.website_url} name={startup.name} size={64} />
              <div className="dbx-title">
                <p>{greeting}{userName ? `, ${userName}` : ""}</p>
                <div>
                  {allStartups.length > 1 ? (
                    <div className="relative min-w-0" ref={switcherRef} onKeyDown={(e) => { if (e.key === "Escape") setSwitcherOpen(false); }}>
                      <h1>
                        <button type="button" aria-expanded={switcherOpen} aria-label={`${startup.name}, switch startup`} onClick={() => setSwitcherOpen(!switcherOpen)}>
                          <span>{startup.name}</span><ChevronDown />
                        </button>
                      </h1>
                      {switcherOpen && (
                        <div className="dbx-menu">
                          {allStartups.map((s) => (
                            <button key={s.id} type="button" aria-current={s.id === startup.id} onClick={() => switchStartup(s)}>
                              <StartupLogo url={s.website_url} name={s.name} size={32} />
                              <span>{s.name}</span>
                              {s.id === startup.id && <Check />}
                            </button>
                          ))}
                          <Link to="/apply"><i><Plus /></i>Add another startup</Link>
                        </div>
                      )}
                    </div>
                  ) : <h1><span>{startup.name}</span></h1>}
                  <span className="dbx-status" data-status={startup.status}>{waitingForBar ? "Waiting for your bar" : STATUS_LABEL[startup.status]}</span>
                </div>
                <p>{startup.description}</p>
              </div>
              {startup.status === "approved" && (
                <div className="dbx-actions">
                  {startup.slug && <Link to="/startup/$slug" params={{ slug: startup.slug }} className="dbx-ghost">View page<ArrowUpRight /></Link>}
                  <BoostClicksButton startupId={startup.id} startupName={startup.name} />
                </div>
              )}
            </header>

            {isPending && (
              <ApplicationCard startup={startup} ready={!waitingForBar} supporter={isSupporter || appOnly} check={check} onCheck={() => checkInstall(startup)} />
            )}

            {startup.status === "rejected" && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-semibold text-red-900">Not approved</p>
                    {startup.rejection_reason ? (
                      <p className="mt-1 text-red-800/90">
                        <span className="font-medium">Reason:</span> {rejectReasonText(startup.rejection_reason)}
                      </p>
                    ) : (
                      <p className="mt-1 text-red-800/80">
                        Fix the issue and resubmit — no need to pay again.
                      </p>
                    )}
                  </div>
                  <Link
                    to="/apply"
                    search={{ resubmit: startup.id } as never}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-red-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-800 transition-colors"
                  >
                    Fix & resubmit →
                  </Link>
                </div>
              </div>
            )}

            {startup.status === "approved" && startup.slug && !startup.founder_quote && (
              <div className="dbx-nudge">
                <p><strong>Add your founder story.</strong> One sentence on why you built it, shown on your public page.</p>
                <Link to="/account" className="dbx-ghost">Add your story<ArrowRight /></Link>
              </div>
            )}

            {needsInstall && (
              <div className="relative overflow-hidden rounded-2xl border border-black/10 bg-[radial-gradient(120%_120%_at_0%_0%,#1b1b1b_0%,#000_55%)] p-6 text-white shadow-sm sm:p-8">
                <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/[0.06] blur-2xl" />
                <div className="relative">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/70">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                    One step left
                  </span>
                  <h2 className="mt-4 text-[22px] font-semibold leading-tight tracking-tight sm:text-[26px]">
                    Your stats start the moment the bar goes live
                  </h2>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/60">
                    You&rsquo;re approved. Paste this snippet on {startup.name} and publish. That&rsquo;s all it takes for your listing to rotate across the network and for impressions, clicks and your visitor map to fill in.
                  </p>
                  <div className="mt-6 flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                    <div className="sb-code-scroll min-w-0 overflow-x-auto rounded-xl border border-white/10 bg-white/[0.05] px-4 py-3">
                      <code className="whitespace-pre font-mono text-[11px] leading-relaxed text-white/70">{snippet}</code>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        onClick={copy}
                        className="sb-press inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-black transition hover:bg-white/90 lg:flex-none"
                      >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copied ? "Copied!" : "Copy script"}
                      </button>
                      <button
                        onClick={() => checkInstall(startup)}
                        className="flex-1 rounded-xl border border-white/15 px-4 py-2.5 text-xs font-medium text-white/70 transition hover:border-white/35 hover:text-white lg:flex-none"
                      >
                        Check now
                      </button>
                    </div>
                  </div>
                  <p className="mt-3 text-[11px] text-white/35">
                    Paste it in the <code className="rounded bg-white/10 px-1 py-0.5 font-mono">&lt;head&gt;</code> of your site, publish, then hit Check now.
                  </p>
                </div>
              </div>
            )}


            <PerformancePanel
              range={range}
              onRange={setRange}
              loading={rangeLoading}
              impressions={stats.impressions}
              clicks={stats.clicks}
              profileViews={profileViews}
              rank={rank}
              chartData={chartData}
              chartLabels={chartLabels}
            />

            {!appOnly && <SignupTrackingPanel startupId={startup.id} range={range} status={startup.status} />}
            {isSupporter && <SupporterNewsletter key={startup.id} startupId={startup.id} approved={startup.status === "approved"} />}

            {!appOnly && <section className="dbx-visitors" aria-label="Visitors on your site">
              <header>
                <h2>Visitors on your site</h2>
                {liveTicker
                  ? <p key={liveTicker.ts} className="dbx-live">Your listing was just seen in {liveTicker.country}</p>
                  : isLive && <p className="dbx-live">Updating live</p>}
              </header>
            {mapLocked ? (
              <div className="relative overflow-hidden rounded-xl border border-black/8 bg-white">
                <div className="pointer-events-none select-none blur-[5px] opacity-60" aria-hidden="true">
                  <LiveVisitorMap scopeStartupId={startup.id} siteVisits={isSupporter} title="Live visitors on your startup" startupName={startup.name} startupLogoUrl={startup.logo_url ?? undefined} />
                </div>
                <div className="absolute inset-0 grid place-items-center bg-white/55 px-6 text-center">
                  <div className="max-w-sm">
                    <p className="text-sm font-semibold text-black">
                      {needsInstall ? "Your visitor map turns on with the script" : "Your visitor map is locked"}
                    </p>
                    <p className="mt-1 text-xs text-black/50">
                      {needsInstall
                        ? "We can't see visitors on your site until the StartupBar script is live there. Paste it once and this fills in within minutes."
                        : "Paste this snippet on your site to unlock your visitor map and on-site stats. Nothing is shown to your visitors."}
                    </p>
                    <div className="mt-3 flex items-center justify-center gap-2">
                      <button
                        onClick={copy}
                        className="sb-press inline-flex items-center gap-1.5 rounded-lg bg-black px-3 py-2 text-xs font-medium text-white transition hover:bg-black/85"
                      >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copied ? "Copied!" : "Copy snippet"}
                      </button>
                      <button
                        type="button"
                        disabled={installStatus === "checking"}
                        onClick={() => checkInstall(startup)}
                        className="sb-press rounded-lg border border-black/10 bg-white px-3 py-2 text-xs font-medium text-black/60 transition hover:border-black/25 hover:text-black disabled:opacity-60"
                      >
                        {installStatus === "checking" ? "Checking…" : "Check now"}
                      </button>

                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <LiveVisitorMap scopeStartupId={startup.id} siteVisits={isSupporter} title="Live visitors on your startup" startupName={startup.name} startupLogoUrl={startup.logo_url ?? undefined} />
            )}
            </section>}

            {isSupporter && (
              <div className="rounded-xl border border-black/8 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-black">Membership</p>
                      <span className="rounded-full border border-black/10 bg-black/[0.04] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-black/45">
                        Supporter
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-black/45">
                      You fund the network instead of showing the bar. Your listing gets a top share of member sites, plus extra turns on startupbar.co.
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] uppercase tracking-wide text-black/35">
                      {startup.supporter_cancel_at_period_end ? "Ends on" : "Renews on"}
                    </p>
                    <p className="text-sm font-semibold text-black">
                      {startup.supporter_until
                        ? new Date(startup.supporter_until).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
                        : "—"}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-black/40">
                  Manage or cancel your membership from your account page.
                </p>
              </div>
            )}

            <div className="dbx-pair">
              <ActivityCard
                title="Sites showing you"
                hint="Members whose visitors saw your startup."
                views={[
                  {
                    label: "Last 7 days",
                    unit: ["view", "views"],
                    rows: byCount(recentHosts).map((h) => ({ id: h.host_id, name: h.name, url: h.website_url, note: `Last shown ${timeAgo(h.last_shown_at)}`, count: h.appearance_count })),
                    empty: needsInstall
                      ? "Your startup starts rotating on member sites once your script is live."
                      : "No member site has shown you in the last 7 days yet.",
                  },
                  {
                    label: "Most clicks",
                    unit: ["click", "clicks"],
                    rows: clickSites.map((c) => ({ id: c.id, name: c.name, url: c.website_url, note: "All time", count: c.clicks })),
                    empty: "No clicks from member sites yet.",
                  },
                ]}
              />
              {!appOnly && <ActivityCard
                title="Shown on your site"
                hint="Members your bar introduced, last 7 days."
                views={[{
                  label: "Last 7 days",
                  unit: ["view", "views"],
                  rows: byCount(recentShown).map((s) => ({ id: s.startup_id, name: s.name, url: s.website_url, note: s.description, count: s.appearance_count })),
                  empty: startup.status !== "approved"
                    ? "This fills in once your startup is approved."
                    : needsInstall
                      ? "This fills in once the script is live on your site."
                      : "This fills in as visitors land on your site.",
                }]}
              />}
            </div>

            {!needsInstall && !waitingForBar && !appOnly && (
              <ScriptCard
                snippet={snippet}
                status={installStatus}
                approved={startup.status !== "rejected"}
                supporter={isSupporter}
                copied={copied}
                onCopy={copy}
                onCheck={() => checkInstall(startup)}
              />
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
