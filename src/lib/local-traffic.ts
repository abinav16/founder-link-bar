// Founders run their own site on localhost with the bar installed. The bar
// still shows there so they can test it, but those views and clicks are not
// real visitors, so they must never reach anyone's stats.

const LOCAL_HOST =
  /^(?:(?:.+\.)?localhost|.+\.local|0\.0\.0\.0|127(?:\.\d{1,3}){3}|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}|\[?::1\]?)$/i;

/** Accepts a bare hostname ("localhost"), one with a port, or a full URL. */
export function isLocalAddress(value: string | null | undefined): boolean {
  const raw = value?.trim();
  if (!raw) return false;
  if (LOCAL_HOST.test(raw)) return true;
  try {
    return LOCAL_HOST.test(new URL(/^https?:\/\//i.test(raw) ? raw : `http://${raw}`).hostname);
  } catch {
    return false;
  }
}

/**
 * True when the browser says the visit came from a page on someone's computer.
 * Deliberately ignores request.url: behind a proxy it can be an internal
 * address, and that would silently stop all counting on the live site.
 */
export function isLocalTraffic(request: Request, ...addresses: (string | null | undefined)[]): boolean {
  return [request.headers.get("origin"), request.headers.get("referer"), ...addresses].some(isLocalAddress);
}
