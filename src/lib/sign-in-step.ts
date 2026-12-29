// The sign in popup on Apply: why people close it, and who left there.
export const LEAVE_REASONS = {
  code: "I don’t want to add code to my site",
  unsure: "I’m not sure how it works",
  later: "I’ll do it later",
} as const;
export type LeaveReason = keyof typeof LEAVE_REASONS;
export const isLeaveReason = (v: unknown): v is LeaveReason => typeof v === "string" && Object.hasOwn(LEAVE_REASONS, v);

/** "news.ycombinator.com" from a full address. Our own pages and anything odd count as no source. */
export function sourceHost(referrer: unknown): string | null {
  if (typeof referrer !== "string" || !referrer) return null;
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "").toLowerCase();
    // Links opened from a phone app name the app, not a site.
    if (host === "com.reddit.frontpage") return "reddit.com";
    return !host || host === "localhost" || host.endsWith("startupbar.co") ? null : host.slice(0, 120);
  } catch { return null; }
}

export type SignInEvent = {
  event_type: string; startup_name: string; website_url: string | null; created_at: string;
  metadata: { moment?: string; reason?: string; country?: string | null; source?: string | null; bar?: string } | null;
};
export type Leaver = {
  site: string; name: string; website: string; last: string; tries: number;
  stoppedAt: "closed" | "google" | "code" | "nothing"; reason: LeaveReason | null; reminder: boolean; offer: boolean; country: string | null; source: string | null; bar: string | null;
};

const siteKey = (url: string | null) => (url ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/+$/, "");

/** Startups that reached the sign in popup and never got past it, newest first. Give it events oldest first. */
export function signInLeavers(events: SignInEvent[]): Leaver[] {
  const found = new Map<string, Leaver>();
  const through = new Set<string>();
  for (const e of events) {
    const site = siteKey(e.website_url);
    const moment = e.metadata?.moment;
    if (!site) continue;
    if (moment === "auth_done" || e.event_type === "submitted") { through.add(site); continue; }
    if (!moment?.startsWith("auth_")) continue;
    const row = found.get(site) ?? { site, name: e.startup_name, website: e.website_url!, last: e.created_at, tries: 0, stoppedAt: "nothing", reason: null, reminder: false, offer: false, country: null, source: null, bar: null } satisfies Leaver;
    row.last = e.created_at;
    if (e.startup_name && e.startup_name !== "(not entered)") row.name = e.startup_name;
    if (moment === "auth_opened") { row.tries++; row.stoppedAt = "nothing"; }
    else if (moment === "auth_google") row.stoppedAt = "google";
    else if (moment === "auth_email_sent" || moment === "auth_code_failed") row.stoppedAt = "code";
    else if (moment === "auth_closed" && row.stoppedAt === "nothing") row.stoppedAt = "closed";
    if (isLeaveReason(e.metadata?.reason)) row.reason = e.metadata.reason;
    if (moment === "auth_reminder") row.reminder = true;
    if (moment === "auth_offer") row.offer = true;
    row.country = e.metadata?.country ?? row.country;
    row.source = e.metadata?.source ?? row.source;
    row.bar = e.metadata?.bar ?? row.bar;
    found.set(site, row);
  }
  return [...found.values()].filter((r) => !through.has(r.site)).sort((a, b) => b.last.localeCompare(a.last));
}

export const STOPPED_AT: Record<Leaver["stoppedAt"], string> = {
  closed: "Closed the popup",
  google: "Pressed Google, didn’t come back",
  code: "Asked for an email code, didn’t use it",
  nothing: "Saw the popup, then left",
};
