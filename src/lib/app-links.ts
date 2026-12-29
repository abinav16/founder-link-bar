/**
 * App Store and Google Play links. A startup can add them next to its website.
 * An app without a website uses its store link as its website_url, so every
 * existing link and click keeps working.
 */
export type Store = "apple" | "google";
export interface AppLink { store: Store; id: string; url: string }
export interface AppLinks { app_store_url?: string | null; play_store_url?: string | null }

export const STORE_NAME: Record<Store, string> = { apple: "App Store", google: "Google Play" };

/** Reads a pasted store link and returns its clean form, or null when it isn't one app's page. */
export function parseAppLink(link: string | null | undefined): AppLink | null {
  const raw = (link ?? "").trim();
  if (!raw) return null;
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return null; }
  const host = u.hostname.toLowerCase();
  if (host === "apps.apple.com" || host === "itunes.apple.com") {
    const m = u.pathname.match(/^\/(?:([a-z]{2})\/)?app\/(?:[^/]+\/)?id(\d+)\/?$/i);
    if (!m) return null;
    // The country stays: some apps are sold in one country only.
    return { store: "apple", id: m[2], url: `https://apps.apple.com/${m[1] ? `${m[1].toLowerCase()}/` : ""}app/id${m[2]}` };
  }
  if (host === "play.google.com" && /^\/store\/apps\/details\/?$/.test(u.pathname)) {
    const id = u.searchParams.get("id") ?? "";
    return /^[a-z]\w*(\.\w+)+$/i.test(id) ? { store: "google", id, url: `https://play.google.com/store/apps/details?id=${id}` } : null;
  }
  return null;
}

/** True for an app that has no website of its own. */
export const isAppOnly = (websiteUrl: string | null | undefined) => parseAppLink(websiteUrl) !== null;

export function isApp(s: AppLinks & { website_url?: string | null }): boolean {
  return !!(s.app_store_url || s.play_store_url) || isAppOnly(s.website_url);
}

/** The stores an app is in, App Store first. */
export function storeLinks(s: AppLinks & { website_url?: string | null }): AppLink[] {
  const links = [s.app_store_url, s.play_store_url, s.website_url].map(parseAppLink).filter((l): l is AppLink => l !== null);
  return (["apple", "google"] as const).flatMap((store) => links.find((l) => l.store === store) ?? []);
}

/** The store a visitor's phone uses, or null on a computer. */
export function phoneStore(browser: string | null | undefined): Store | null {
  const ua = browser ?? "";
  // Windows phones claimed to be both.
  if (/windows/i.test(ua)) return null;
  return /iphone|ipad|ipod/i.test(ua) ? "apple" : /android/i.test(ua) ? "google" : null;
}

/** The store page to open for this visitor, or null to open the website. */
export function appFor(s: AppLinks & { website_url?: string | null }, browser: string | null | undefined): AppLink | null {
  const links = storeLinks(s);
  const phone = phoneStore(browser);
  return links.find((l) => l.store === phone) ?? (isAppOnly(s.website_url) ? links[0] : null);
}

/** False for an app this visitor's phone can't install and that has no website to show instead. */
export function worksFor(s: AppLinks & { website_url?: string | null }, browser: string | null | undefined): boolean {
  const phone = phoneStore(browser);
  return !phone || !isAppOnly(s.website_url) || storeLinks(s).some((l) => l.store === phone);
}

/** "App Store and Google Play" */
export const storeNames = (links: AppLink[]) => links.map((l) => STORE_NAME[l.store]).join(" and ");

/** Google Play passes this on to the app's own install report. Apple has no open equivalent. */
export function trackedStoreUrl(link: AppLink, medium: string): string {
  if (link.store === "apple") return link.url;
  const u = new URL(link.url);
  u.searchParams.set("referrer", `utm_source=startupbar&utm_medium=${medium}`);
  return u.toString();
}
