export interface AppDetails { name: string; icon: string }

const unescape = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** Reads the name and icon out of a Google Play page. */
export function readPlayPage(html: string): AppDetails | null {
  const meta = (key: string) => html.match(new RegExp(`<meta property="og:${key}" content="([^"]*)"`))?.[1];
  const name = unescape(meta("title") ?? "").replace(/ [-–] Apps on Google Play$/, "").trim();
  const icon = (meta("image") ?? "").replace(/=[^/=]*$/, "");
  return name && /^https:\/\/play-lh\.googleusercontent\.com\//.test(icon) ? { name, icon: `${icon}=s256` } : null;
}
