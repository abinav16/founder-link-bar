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

function hostInstallKey(rawUrl: string): string {
  return parseSiteUrl(rawUrl)?.hostname.replace(/^www\./i, "").toLowerCase() ?? "";
}

/** A root site keeps its legacy key; separate path-based products get their own ID. */
export function siteInstallKey(rawUrl: string): string {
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
  createId?: () => string;
};

/**
 * Reuse the ID already issued for this exact site. Moving to another path must
 * not carry that path's ID along, and an old host-only ID must not be reused
 * for a path-based product (the paid-listing collision this guards against).
 */
export function resolvePinnedInstallId({
  rawUrl,
  fallback,
  savedIds,
  siteChanged,
  createId = () => crypto.randomUUID(),
}: InstallIdOptions): { key: string; id: string } {
  const key = siteInstallKey(rawUrl);
  if (!key) return { key: "", id: fallback };

  const saved = savedIds[key];
  if (saved && INSTALL_ID_RE.test(saved)) return { key, id: saved };

  const legacyKey = hostInstallKey(rawUrl);
  const fallbackIsLegacyHostId = key !== legacyKey && savedIds[legacyKey] === fallback;
  const id = siteChanged || fallbackIsLegacyHostId || !INSTALL_ID_RE.test(fallback)
    ? createId()
    : fallback;
  return { key, id };
}
