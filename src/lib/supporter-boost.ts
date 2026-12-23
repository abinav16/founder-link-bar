import { weightedPick } from "./pick-weights";

/**
 * How often Supporters appear in the bar. They pay instead of showing the bar,
 * so they get the same top share as the most generous free members, spent on
 * the sites whose visitors really click.
 */

/** Same ceiling as the free members who send the most views (see pick-weights). */
export const SUPPORTER_WEIGHT = 4;
/** On StartupBar's own site, every second bar on average goes to a Supporter. */
export const OWN_SITE_SUPPORTER_SHARE = 0.5;

/** Views of average behaviour mixed into every site, so a few clicks on a tiny site prove little. */
const PRIOR_VIEWS = 500;
const MIN_FACTOR = 0.25;
const MAX_FACTOR = 2;

export interface HostStats { views: number; clicks: number }

/**
 * A multiplier per host site: above 1 where visitors click more than usual,
 * below 1 where they hardly ever do. Scaled so the views-weighted average stays
 * near 1, which moves a Supporter's views around rather than adding or losing any.
 */
export function hostFactors(hosts: Record<string, HostStats>): Record<string, number> {
  const all = Object.values(hosts);
  const views = all.reduce((n, h) => n + h.views, 0);
  const clicks = all.reduce((n, h) => n + h.clicks, 0);
  if (!views || !clicks) return {};
  const usual = clicks / views;
  const clamp = (n: number) => Math.max(MIN_FACTOR, Math.min(MAX_FACTOR, n));
  const raw = Object.entries(hosts).map(([id, h]) =>
    [id, h.views, clamp((h.clicks + PRIOR_VIEWS * usual) / (h.views + PRIOR_VIEWS) / usual)] as const);
  const mean = raw.reduce((n, [, v, f]) => n + v * f, 0) / views;
  return Object.fromEntries(raw.map(([id, , f]) => [id, clamp(f / mean)]));
}

interface PickOptions {
  weights: Record<string, number>;
  /** Ids of the current Supporters. */
  supporters: ReadonlySet<string>;
  /** This host's multiplier from hostFactors; 1 when unknown. */
  hostFactor?: number;
  /** True on startupbar.co itself. */
  ownSite?: boolean;
  random?: () => number;
}

/** Picks the startup for one bar. Without Supporters this is the plain weighted pick. */
export function pickForBar<T extends { id: string }>(items: T[], { weights, supporters, hostFactor = 1, ownSite = false, random = Math.random }: PickOptions): T {
  const paying = items.filter((s) => supporters.has(s.id));
  if (!paying.length) return weightedPick(items, weights);
  // Equal chances each, so several Supporters take turns.
  if (ownSite && random() < OWN_SITE_SUPPORTER_SHARE) return paying[Math.floor(random() * paying.length)];
  const boosted = { ...weights };
  for (const s of paying) boosted[s.id] = SUPPORTER_WEIGHT * hostFactor;
  return weightedPick(items, boosted);
}

const TTL_MS = 10 * 60_000;
let cache: { at: number; factors: Record<string, number> } | null = null;

/** Multipliers from each site's last 7 days. Never throws: a failure just means no steering. */
// Loosely typed on purpose: the caller passes a publishable-key client.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function getHostFactors(supabase: any, ids: string[]): Promise<Record<string, number>> {
  const now = Date.now();
  if (cache && now - cache.at < TTL_MS) return cache.factors;
  const last = cache?.factors ?? {};
  // Set first, so a burst of visitors shares one refresh and a failure waits its turn.
  cache = { at: now, factors: last };
  try {
    // The function returns 7 rows per startup and responses stop at 1000 rows.
    const chunks = Array.from({ length: Math.ceil(ids.length / 120) }, (_, i) => ids.slice(i * 120, (i + 1) * 120));
    const parts = await Promise.all(chunks.map((slice) => supabase.rpc("public_startup_daily_v2", { _ids: slice })));
    if (parts.some((p) => p.error || !Array.isArray(p.data))) return last;
    const hosts: Record<string, HostStats> = {};
    for (const row of parts.flatMap((p) => p.data)) {
      const h = (hosts[row.startup_id] ??= { views: 0, clicks: 0 });
      h.views += Number(row.given) || 0;
      h.clicks += Number(row.clicks_given) || 0;
    }
    cache = { at: now, factors: hostFactors(hosts) };
    return cache.factors;
  } catch {
    return last;
  }
}
