export interface RejectReason {
  value: string;
  label: string;
  hint: string;
  /** Only makes sense for members who show the bar, so never offered for Supporters. */
  needsBar?: boolean;
}

/** Each value has a matching email in supabase/functions/send-email. */
export const REJECT_REASONS: RejectReason[] = [
  { value: "not_allowed_type", label: "Site type not allowed", hint: "Directory, affiliate, adult, gambling, scraper, link farm, etc." },
  { value: "code_removed", label: "Code removed", hint: "They had the bar and took it off. The email asks them why.", needsBar: true },
  { value: "widget_not_installed", label: "Widget not installed", hint: "Embed script is missing from the site's <head>.", needsBar: true },
  { value: "widget_hidden", label: "Widget bar is hidden", hint: "Script is installed but bar is hidden via CSS or wrapped in a 0-height element.", needsBar: true },
  { value: "csp_blocked", label: "CSP blocks our widget script", hint: "script-src refuses to load startupbar.co/widget/loader.js.", needsBar: true },
  { value: "csp_frame_blocked", label: "CSP blocks the widget iframe", hint: "Script loads, but frame-src / default-src blocks the startupbar.co iframe — visitor sees a broken frame icon.", needsBar: true },
  { value: "low_quality", label: "Site not ready / low quality", hint: "Placeholder content, broken pages, coming-soon, no real product." },
  { value: "duplicate", label: "Duplicate submission", hint: "We already have this startup or domain on file." },
  { value: "broken_site", label: "Site unreachable", hint: "Site returned an error, timed out, or wouldn't load." },
  { value: "generic", label: "Other (generic rejection)", hint: "Use the note field below to add context." },
];

/** Plain words for the founder's dashboard. Older rows may hold free text, shown as it is. */
export function rejectReasonText(value: string): string {
  if (value === "generic") return "Not a fit right now. Check your email for details.";
  return REJECT_REASONS.find((r) => r.value === value)?.label ?? value;
}

export function rejectReasonsFor(supporter: boolean): RejectReason[] {
  return supporter ? REJECT_REASONS.filter((r) => !r.needsBar) : REJECT_REASONS;
}

/** The reason to preselect, from what the install check found. */
export function suggestedReason({ badge, supporter, warned, everSeen }: { badge: string; supporter: boolean; warned: boolean; everSeen: boolean }): string {
  if (supporter) return "not_allowed_type";
  if (badge === "removed") return "code_removed";
  if (warned || badge === "missing") return everSeen ? "code_removed" : "widget_not_installed";
  if (badge === "csp-blocked") return "csp_blocked";
  if (badge === "hidden") return "widget_hidden";
  if (badge === "error") return "broken_site";
  return "not_allowed_type";
}
