import { useState } from "react";
import { Check, Globe, Map as MapIcon, Palette, RotateCw, UserPlus, X } from "lucide-react";
import { COUNTRY_NAMES, flagEmoji } from "@/lib/geo-centroids";
import { avatarUrl, handleAvatarError } from "@/lib/fun-name";

export const MAP_THEMES = [
  { id: "dark-v11",             label: "Midnight",  style: "mapbox://styles/mapbox/dark-v11",             dot: "#2c3a5e" },
  { id: "light-v11",            label: "Light",     style: "mapbox://styles/mapbox/light-v11",            dot: "#f0ede8" },
  { id: "satellite-v9",         label: "Satellite", style: "mapbox://styles/mapbox/satellite-v9",         dot: "#1a3a5c" },
  { id: "navigation-night-v1",  label: "Nav Night", style: "mapbox://styles/mapbox/navigation-night-v1",  dot: "#1a1f2e" },
  { id: "outdoors-v12",         label: "Outdoors",  style: "mapbox://styles/mapbox/outdoors-v12",         dot: "#4a7c59" },
] as const;

export interface FeedEvent {
  id: string;
  name: string;
  flag: string;
  country: string;
  path: string;
  device: string;
  referrerName: string;
  ts: number;
}

export type FilterType = "referrer" | "country" | "device";
export interface ActiveFilter { type: FilterType; value: string }

export function matchesFilter(item: { country: string; device: string; referrerName: string }, filter: ActiveFilter | null): boolean {
  if (!filter) return true;
  if (filter.type === "referrer") return item.referrerName === filter.value;
  if (filter.type === "country") return item.country === filter.value;
  return item.device === filter.value;
}

/** "StartupBar (site.com)" means the visitor clicked our bar on site.com. */
export function sourceLabel(name: string) {
  return name.startsWith("StartupBar (") ? name.slice(12, -1) : name;
}

function filterLabel(filter: ActiveFilter) {
  if (filter.type === "country") return COUNTRY_NAMES[filter.value] ?? filter.value;
  if (filter.type === "referrer") return sourceLabel(filter.value);
  return filter.value.charAt(0).toUpperCase() + filter.value.slice(1);
}

function shortAgo(ts: number, now: number) {
  const minutes = Math.floor((now - ts) / 60000);
  if (minutes < 1) return "now";
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h`;
}

const TABS: { type: FilterType; label: string }[] = [
  { type: "country", label: "Countries" },
  { type: "referrer", label: "Sources" },
  { type: "device", label: "Devices" },
];

export function VisitorStats({ total, liveCount, counts, filter, onToggle, onClear }: {
  total: number;
  liveCount: number;
  counts: Record<FilterType, Map<string, number>>;
  filter: ActiveFilter | null;
  onToggle: (type: FilterType, value: string) => void;
  onClear: () => void;
}) {
  const [tab, setTab] = useState<FilterType>("country");
  const rows = [...counts[tab].entries()].sort((a, b) => b[1] - a[1]);
  const top = rows[0]?.[1] ?? 1;

  return (
    <div className="lvm-stats">
      <div className="lvm-total">
        <strong>{total.toLocaleString("en-US")}</strong>
        <span>visitor{total === 1 ? "" : "s"} today</span>
        {liveCount > 0 && <em><i />{liveCount} here now</em>}
      </div>
      <div className="lvm-tabs" role="group" aria-label="Group visitors by">
        {TABS.map((t) => <button key={t.type} type="button" aria-pressed={tab === t.type} onClick={() => setTab(t.type)}>{t.label}</button>)}
      </div>
      <div className="lvm-rows">
        {rows.map(([value, count]) => {
          const on = filter?.type === tab && filter.value === value;
          return (
            <button key={value} type="button" className="lvm-row" aria-pressed={on} title={on ? "Show everyone" : "Show only these visitors"} onClick={() => onToggle(tab, value)}>
              <i style={{ width: `${Math.max(3, (count / top) * 100)}%` }} />
              {tab === "country" && <span aria-hidden="true">{flagEmoji(value)}</span>}
              <span>{filterLabel({ type: tab, value })}</span>
              <b>{count}</b>
            </button>
          );
        })}
        {rows.length === 0 && <p>Your first visitor today will show up here.</p>}
      </div>
      {filter && <button type="button" className="lvm-clear" onClick={onClear}>Only {filterLabel(filter)} <X aria-hidden="true" /><span className="sr-only">Clear filter</span></button>}
    </div>
  );
}

export function VisitorFeed({ feed, liveIds, now, detail }: { feed: FeedEvent[]; liveIds: Set<string>; now: number; detail: "source" | "page" }) {
  return (
    <div className="lvm-feed">
      <h3>Latest visitors</h3>
      <ul tabIndex={0} aria-label="Latest visitors">
        {feed.map((f) => (
          <li key={f.id}>
            <span className="lvm-avatar" data-live={liveIds.has(f.id)}>
              <img src={avatarUrl(f.id)} data-sbid={f.id} onError={handleAvatarError} width={34} height={34} alt="" loading="lazy" />
            </span>
            <span>
              <strong>{f.name}</strong>
              <span>{f.country && `${f.flag} ${COUNTRY_NAMES[f.country] ?? f.country} · `}{detail === "source" ? sourceLabel(f.referrerName) : f.path.split("?")[0]}</span>
            </span>
            <time>{shortAgo(f.ts, now)}</time>
          </li>
        ))}
        {feed.length === 0 && <li className="is-empty">No visitors yet today.</li>}
      </ul>
    </div>
  );
}

/** Says what the faces and lights on the globe stand for. */
export function MapKey() {
  const face = (seed: string) => <img src={avatarUrl(seed)} data-sbid={seed} onError={handleAvatarError} width={20} height={20} alt="" />;
  return (
    <ul className="lvm-key" aria-label="What the map shows">
      <li data-tone="live">{face("key-live")}Here now</li>
      <li>{face("key-recent")}Latest visitors</li>
      <li><i />Earlier today</li>
    </ul>
  );
}

export function MapControls({ projection, spinning, theme, simulating, onProjection, onSpin, onTheme, onSimulate }: {
  projection: "globe" | "mercator";
  spinning: boolean;
  theme: string;
  simulating: boolean;
  onProjection: (p: "globe" | "mercator") => void;
  onSpin: () => void;
  onTheme: (id: string) => void;
  onSimulate?: () => void;
}) {
  const [picking, setPicking] = useState(false);
  return (
    <div className="lvm-controls" onKeyDown={(e) => { if (e.key === "Escape") setPicking(false); }}>
      <button type="button" aria-pressed={projection === "globe"} aria-label="Globe view" title="Globe view" onClick={() => onProjection("globe")}><Globe /></button>
      <button type="button" aria-pressed={projection === "mercator"} aria-label="Flat map" title="Flat map" onClick={() => onProjection("mercator")}><MapIcon /></button>
      <button type="button" aria-pressed={spinning && projection === "globe"} aria-label="Spin the globe" title="Spin the globe" onClick={onSpin}><RotateCw /></button>
      <button type="button" aria-expanded={picking} aria-label="Map style" title="Map style" onClick={() => setPicking((v) => !v)}><Palette /></button>
      {onSimulate && <button type="button" disabled={simulating} aria-label="Simulate a visitor" title="Simulate a visitor" onClick={onSimulate}><UserPlus /></button>}
      {picking && (
        <>
          <div className="lvm-scrim" onMouseDown={() => setPicking(false)} />
          <div className="lvm-themes">
            {MAP_THEMES.map((t) => (
              <button key={t.id} type="button" aria-pressed={theme === t.id} onClick={() => { onTheme(t.id); setPicking(false); }}>
                <i style={{ background: t.dot }} />{t.label}{theme === t.id && <Check />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
