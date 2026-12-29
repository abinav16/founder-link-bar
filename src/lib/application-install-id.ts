import { parseAppLink } from "./app-links";

export const INSTALL_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseSiteUrl(rawUrl: string): URL | null {
  const value = rawUrl.trim();
  if (!value) return null;
  try {
    return new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
}

/** A root site keeps its legacy key; separate path-based products get their own ID. */
export function siteInstallKey(rawUrl: string): string {
  // Every app in a store shares its host, so the app itself is the key.
  const app = parseAppLink(rawUrl);
  if (app) return `${app.store}:${app.id}`;
  const url = parseSiteUrl(rawUrl);
  if (!url) return "";
  const host = url.hostname.replace(/^www\./i, "").toLowerCase();
  if (!host) return "";
  const path = url.pathname.replace(/\/+$/, "");
  return `${host}${path}`;
}

type InstallIdOptions = {
  rawUrl: string;
  fallback: string;
  savedIds: Record<string, string>;
  siteChanged: boolean;
  restoredSiteUrl?: string;
  explicitReturnId?: boolean;
  createId?: () => string;
};

/**
 * Reuse the ID already issued for this exact site. Moving to another path must
 * not carry that path's ID along. A legacy host pin alone does not establish
 * which product owns an ID; restored same-site drafts must keep their snippet.
 */
export function resolvePinnedInstallId({
  rawUrl,
  fallback,
  savedIds,
  siteChanged,
  restoredSiteUrl = "",
  explicitReturnId = false,
  createId = () => crypto.randomUUID(),
}: InstallIdOptions): { key: string; id: string } {
  const key = siteInstallKey(rawUrl);
  if (!key) return { key: "", id: fallback };

  const validFallback = INSTALL_ID_RE.test(fallback);
  if (!siteChanged && validFallback && (explicitReturnId || siteInstallKey(restoredSiteUrl) === key)) {
    return { key, id: fallback };
  }

  const saved = savedIds[key];
  if (saved && INSTALL_ID_RE.test(saved)) return { key, id: saved };

  const ownedByAnotherPath = Object.entries(savedIds).some(([savedKey, id]) =>
    savedKey !== key && savedKey.includes("/") && id === fallback);
  const id = siteChanged || ownedByAnotherPath || !validFallback
    ? createId()
    : fallback;
  return { key, id };
}
