import { PageError, fetchText, safeSnippetUrl } from "./snippet.ts";

// Deliberately loose: any trace of the bar keeps a startup from being paused.
const MARKER = /startupbar\.co\/widget|widget\/loader\.js|data-startup(?:bar)?-(?:id|slot)|startupbar-loader/i;
const MAX_SCRIPTS = 20;

/** Mirrors src/lib/widget-install-evidence.ts; edge functions bundle independently. */
function stripHtmlComments(html: string): string {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>|<!--[\s\S]*?-->/gi, (part) => (part.startsWith("<!--") ? "" : part));
}

function ownScripts(html: string, page: URL): URL[] {
  const found = new Map<string, URL>();
  for (const [tag] of html.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
    const isLink = /^<link/i.test(tag);
    if (isLink && !/\brel\s*=\s*["']?modulepreload/i.test(tag) && !/\bas\s*=\s*["']?script/i.test(tag)) continue;
    const raw = tag.match(isLink ? /\shref\s*=\s*["']([^"']+)["']/i : /\ssrc\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!raw) continue;
    try {
      const url = new URL(raw, page);
      if (url.origin === page.origin) found.set(url.href, url);
    } catch { /* Not a usable address. */ }
  }
  return [...found.values()];
}

/** An app without a website is listed under its store page, where no bar can be. */
export const isAppStore = (websiteUrl: string) => /^https:\/\/(apps\.apple|play\.google)\.com\//.test(websiteUrl);

export type BarState = "present" | "switched_off" | "missing" | "unknown";

/** "unknown" whenever the site could not be read in full; it never leads to a pause. */
export async function findBar(websiteUrl: string, lastPageUrl: string | null, fetcher: typeof fetch = fetch): Promise<BarState> {
  const home = safeSnippetUrl(websiteUrl);
  if (!home) return "unknown";
  const pages = [home];
  const inner = lastPageUrl ? safeSnippetUrl(lastPageUrl) : null;
  const domain = home.hostname.replace(/^www\./, "");
  if (inner && inner.href !== home.href && (inner.hostname.replace(/^www\./, "") === domain || inner.hostname.endsWith(`.${domain}`))) pages.push(inner);

  let switchedOff = false;
  let unknown = false;
  for (const page of pages) {
    try {
      const { text, url } = await fetchText(page, /text\/html/i, fetcher);
      const live = stripHtmlComments(text);
      if (MARKER.test(live)) return "present";
      if (MARKER.test(text)) switchedOff = true;
      const scripts = ownScripts(live, url);
      if (scripts.length > MAX_SCRIPTS) unknown = true;
      const bodies = await Promise.all(scripts.slice(0, MAX_SCRIPTS).map((script) =>
        fetchText(script, /javascript|ecmascript|text\/plain|octet-stream/i, fetcher).then((r) => r.text, () => null)));
      if (bodies.some((body) => body !== null && MARKER.test(body))) return "present";
      if (bodies.includes(null)) unknown = true;
    } catch (e) {
      // An inner page that was deleted since is not a reason to doubt the rest.
      const deleted = page !== home && e instanceof PageError && (e.status === 404 || e.status === 410);
      if (!deleted) unknown = true;
    }
  }
  if (unknown) return "unknown";
  return switchedOff ? "switched_off" : "missing";
}
