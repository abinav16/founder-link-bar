import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";

export type RangeKey = "24h" | "7d" | "30d" | "all";

const RANGES: { key: RangeKey; label: string; during: string }[] = [
  { key: "24h", label: "24h", during: "in the last 24 hours" },
  { key: "7d", label: "7 days", during: "in the last 7 days" },
  { key: "30d", label: "30 days", during: "in the last 30 days" },
  { key: "all", label: "All time", during: "since you joined" },
];

function useCountUp(target: number) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setValue(target); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / 800);
      setValue(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return value;
}

function Count({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const shown = useCountUp(value);
  return <>{decimals ? shown.toFixed(decimals) : Math.round(shown).toLocaleString()}</>;
}

/** Round a maximum up to a tidy axis top: 1, 2, 4, 5 or 10 times a power of ten. */
function axisTop(max: number) {
  if (max <= 4) return 4;
  const unit = 10 ** Math.floor(Math.log10(max));
  return ([1, 2, 4, 5, 10].find((step) => step * unit >= max) ?? 10) * unit;
}

const compact = (n: number) => (n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(+n.toFixed(1)));

function ImpressionsChart({ data, labels }: { data: number[]; labels: string[] }) {
  const [active, setActive] = useState<number | null>(null);
  const top = axisTop(Math.max(...data, 0));
  const every = Math.ceil(data.length / 8 - 0.5);
  return (
    <div className="dbx-chart">
      <div className="dbx-grid" aria-hidden="true">
        {[top, top / 2, 0].map((line) => <span key={line}><i>{compact(line)}</i></span>)}
      </div>
      <div className="dbx-bars" onMouseLeave={() => setActive(null)} data-active={active !== null} data-dense={data.length >= 10} data-days={data.length === 30}>
        {data.map((value, i) => (
          <button
            key={i}
            type="button"
            className="dbx-col"
            data-on={active === i}
            aria-label={`${labels[i] || `Bar ${i + 1}`}: ${value.toLocaleString()} impressions`}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            onClick={() => setActive(i)}
          >
            <span className="dbx-track">
              <span className="dbx-bar" style={{ height: `${(value / top) * 100}%`, animationDelay: `${i * 18}ms` }}>
                {active === i && (
                  <span className="dbx-tip" data-edge={i < data.length / 6 ? "start" : i >= data.length * (5 / 6) ? "end" : undefined}>
                    <b>{value.toLocaleString()}</b>{labels[i] ? ` ${labels[i]}` : ""}
                  </span>
                )}
              </span>
            </span>
            <span className="dbx-label">{(data.length - 1 - i) % every === 0 ? labels[i] : ""}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** The server only names a few of the 30 days; the last bar is always today (UTC). */
function dayLabels(days: number) {
  return Array.from({ length: days }, (_, i) => new Date(Date.now() - (days - 1 - i) * 86_400_000)
    .toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" }));
}

export function PerformancePanel({ range, onRange, loading, impressions, clicks, profileViews, rank, chartData, chartLabels }: {
  range: RangeKey;
  onRange: (range: RangeKey) => void;
  loading: boolean;
  impressions: number;
  clicks: number;
  /** null while counting, "failed" when the count could not be read. */
  profileViews: number | null | "failed";
  rank: number | null;
  chartData: number[];
  chartLabels: string[];
}) {
  const during = RANGES.find((r) => r.key === range)!.during;
  const rate = impressions > 0 ? (clicks / impressions) * 100 : 0;
  // A new listing has no history, so skip the empty months before it joined.
  const first = range === "all" ? chartData.findIndex((v) => v > 0) : 0;
  const from = first > 0 ? Math.min(first, Math.max(0, chartData.length - 6)) : 0;

  const labels = range === "30d" && chartData.length === 30 ? dayLabels(30) : chartLabels;

  return (
    <section className="dbx-perf" aria-label="Performance" aria-busy={loading}>
      <header>
        <h2>Performance</h2>
        <div className="dbx-switch" role="group" aria-label="Time range">
          {RANGES.map((r) => (
            <button key={r.key} type="button" aria-pressed={range === r.key} onClick={() => onRange(r.key)}>{r.label}</button>
          ))}
        </div>
      </header>
      <div className="dbx-perf-grid" data-loading={loading}>
        <div className="dbx-main">
          <p className="dbx-kicker">Impressions</p>
          <strong className="dbx-hero-number"><Count value={impressions} /></strong>
          <p className="dbx-note">Times your startup was shown {during}</p>
          <ImpressionsChart key={range} data={chartData.slice(from)} labels={labels.slice(from)} />
        </div>
        <div className="dbx-tiles">
          <div>
            <p>Clicks</p>
            <strong><Count value={clicks} /></strong>
            <small>Visits sent to your site</small>
          </div>
          <div>
            <p>Click rate</p>
            <strong><Count value={rate} decimals={1} />%</strong>
            <small>{clicks > 0 ? `1 click every ${Math.round(impressions / clicks).toLocaleString()} views` : "No clicks yet"}</small>
          </div>
          <div>
            <p>Profile views</p>
            <strong data-waiting={profileViews === null}>{typeof profileViews === "number" ? <Count value={profileViews} /> : "–"}</strong>
            <small>{profileViews === "failed" ? "Count not available right now" : profileViews === null ? "Counting…" : "On your StartupBar page"}</small>
          </div>
          <Link to="/leaderboard" className="dbx-rank">
            <p>Network rank</p>
            <strong>{rank ? `#${rank}` : "–"}</strong>
            <small>By impressions, all time</small>
          </Link>
        </div>
      </div>
    </section>
  );
}
