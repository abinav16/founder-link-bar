type Placement = "top" | "bottom";

// The fallback link stays in the static HTML so search crawlers (which never
// run JavaScript) still register a backlink from every partner site. It is
// visually hidden and never affects the page layout.
const FALLBACK_LINK = `<a href="https://startupbar.co" target="_blank" rel="noopener" style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0">StartupBar</a>`;

/** Supporters get a tracking-only snippet: it renders nothing and only powers their own stats. */
export function installSnippet(startupId: string, supporter = false): string {
  return `<script async src="https://startupbar.co/widget/loader.js" data-startup-id="${startupId}"${supporter ? ' data-mode="track"' : ""}></script>\n${FALLBACK_LINK}`;
}

/** Ready-to-paste prompt for founders who build with an AI agent (Lovable, Cursor, v0…). */
export function agentPrompt({ startupId, placement, supporter = false }: { startupId: string; placement: Placement; supporter?: boolean }): string {
  const snippet = installSnippet(startupId, supporter);
  if (supporter) return [
    "Add the StartupBar analytics snippet to my website.",
    "",
    "1. Paste this code inside the <head> tag of every page:",
    `   ${snippet}`,
    "",
    "2. It renders nothing on the page — no bar, no banner, no layout change.",
    "   Do NOT add any CSS, padding or offsets for it.",
    "   The small hidden link is required: keep it exactly as-is.",
    "",
    "3. If the site has a Content-Security-Policy, add:",
    "   script-src https://startupbar.co;",
    "",
    "4. Do not change anything else on the site.",
    "",
    "IMPORTANT: Make sure to publish the website after installing the code.",
    "Publishing is required so the installation can be detected and verified.",
  ].join("\n");
  return [
    "Add the StartupBar widget to my website.",
    "",
    "1. Paste this code inside the <head> tag of every page:",
    `   ${snippet}`,
    "   The small hidden link is required: keep it exactly as-is.",
    "",
    ...(placement === "bottom"
      ? [
          "2. The widget is a 36px bar pinned to the very bottom of the page. It reserves",
          "   its own space automatically, so do NOT add any extra CSS, padding or offsets.",
          "   Only make sure nothing else of mine is fixed to the bottom of the screen",
          "   (cookie banners, chat bubbles); if something is, lift it by 36px.",
        ]
      : [
          "2. The widget is a 36px bar pinned to the very top of the page. The loader already",
          "   shifts most fixed/sticky headers down automatically. Only if my header still",
          "   hides behind the bar, push it down by 36px (e.g. header { top: 36px }).",
        ]),
    "",
    "3. If the site has a Content-Security-Policy, add these directives:",
    "   script-src https://startupbar.co;",
    "   frame-src https://startupbar.co;",
    "   img-src 'self' data: https://www.google.com https://*.googleusercontent.com;",
    "",
    "4. Do not change anything else on the site.",
  ].join("\n");
}

/** A short note the founder can forward to whoever looks after their website. */
export function developerMessage({ startupId, url, placement }: { startupId: string; url: string; placement: Placement }): string {
  const site = url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return [
    "Hi,",
    "",
    `Could you add this code to ${site || "our website"}? It goes inside the <head> of every page:`,
    "",
    installSnippet(startupId),
    "",
    `It shows a slim 36px bar at the ${placement} of the page and makes its own space, so nothing else needs to change. Please keep the small hidden link next to it.`,
    "",
    "If the site has a Content Security Policy, please also allow:",
    "script-src https://startupbar.co;",
    "frame-src https://startupbar.co;",
    "",
    "Once it is published there is nothing more to do. StartupBar notices it by itself.",
    "",
    "Thank you!",
  ].join("\n");
}
