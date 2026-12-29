import { createServerFn } from "@tanstack/react-start";
import { parseAppLink, type AppLink } from "./app-links";
import { readPlayPage, type AppDetails } from "./app-page";

/** Null when the store has no such app. Throws when the store can’t be reached, so the page tries again. */
async function load(link: AppLink): Promise<AppDetails | null> {
  const signal = AbortSignal.timeout(6000);
  if (link.store === "google") {
    const res = await fetch(`${link.url}&hl=en&gl=US`, { signal });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Google Play answered ${res.status}`);
    return readPlayPage(await res.text());
  }
  const country = link.url.match(/apple\.com\/([a-z]{2})\//)?.[1];
  const res = await fetch(`https://itunes.apple.com/lookup?id=${link.id}${country ? `&country=${country}` : ""}`, { signal });
  if (!res.ok) throw new Error(`The App Store answered ${res.status}`);
  const app = ((await res.json()) as { results?: { trackName?: string; artworkUrl512?: string }[] }).results?.[0];
  return app?.trackName && app.artworkUrl512?.startsWith("https://") ? { name: app.trackName, icon: app.artworkUrl512.replace("512x512bb", "256x256bb") } : null;
}

/** An app's name and icon from its store page. Null when the store has no such app. */
export const getAppDetails = createServerFn({ method: "GET" })
  .inputValidator((d: { link: string }) => ({ link: String(d.link).slice(0, 400) }))
  .handler(async ({ data }): Promise<AppDetails | null> => {
    const link = parseAppLink(data.link);
    return link ? load(link) : null;
  });
