import { parseAppLink } from "./app-links";

/** Host and path of a link, the way people compare sites: no www, no trailing slash. */
function place(link: string): { host: string; path: string } | null {
  const app = parseAppLink(link);
  if (app) return { host: app.store, path: `/${app.id.toLowerCase()}` };
  try {
    const u = new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`);
    if (!u.hostname.includes(".")) return null;
    return { host: u.hostname.replace(/^www\./, "").toLowerCase(), path: u.pathname.replace(/\/(index\.html?)?$/i, "").toLowerCase() };
  } catch { return null; }
}

export const siteHost = (link: string) => place(link)?.host ?? "";

/**
 * The startup a link belongs to. Several products can share one host
 * (kindbyte.co.uk/pinforge), so a listing with a path only matches links under
 * that path, and the most specific listing wins.
 */
export function findListedStartup<S extends { website_url: string | null }>(link: string, startups: S[]): S | null {
  const target = place(link);
  if (!target) return null;
  let best: { startup: S; depth: number } | null = null;
  for (const startup of startups) {
    const listed = place(startup.website_url ?? "");
    if (!listed || listed.host !== target.host) continue;
    if (listed.path && target.path !== listed.path && !target.path.startsWith(`${listed.path}/`)) continue;
    if (!best || listed.path.length > best.depth) best = { startup, depth: listed.path.length };
  }
  return best?.startup ?? null;
}
