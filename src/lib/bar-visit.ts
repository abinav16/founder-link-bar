import { readSite } from "@/lib/read-site";

// People who click the STARTUPBAR pill land on /from-the-bar with the site they
// came from in the link. It is kept for the rest of their visit, so an
// application can be traced back to the bar even after they click around.
const KEY = "sb_from_bar";
const NO_SITE = "-";

/** The site whose bar was clicked, "" when it is unknown, or null when the link isn't from the pill. */
export function barSiteFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  if (params.get("utm_medium") !== "badge" || params.get("utm_source") !== "startupbar") return null;
  return readSite(params.get("_sbvia") ?? "")?.host.toLowerCase() ?? "";
}

/** Same answers as barSiteFromSearch, for the whole visit. */
export function barVisit(): string | null {
  if (typeof window === "undefined") return null;
  const now = barSiteFromSearch(window.location.search);
  try {
    if (now !== null) sessionStorage.setItem(KEY, now || NO_SITE);
    const kept = sessionStorage.getItem(KEY);
    return kept === null ? null : kept === NO_SITE ? "" : kept;
  } catch {
    return now;
  }
}

/** The address we record for a page. Apply also says which bar the visit began on. */
export function visitPath(path: string, search: string, bar: string | null): string {
  if (bar === null || !path.startsWith("/apply")) return path + search;
  const params = new URLSearchParams(search);
  params.set("utm_source", "startupbar");
  params.set("utm_medium", "badge");
  if (bar) params.set("_sbvia", bar);
  return `${path}?${params}`;
}
