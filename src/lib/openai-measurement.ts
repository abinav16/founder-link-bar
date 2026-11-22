import { reportOpenAIRegistration } from "./openai-conversion.functions";
import { canTrack, onConsentChange, readChoice, saveChoices } from "./consent";

export const OPENAI_PIXEL_ID = "7tBzEkRDj3GF2syxMLm9FB";
const NOTICE = "openai-measurement-2026-11-23";

let revision = 0;
const attempted = new Set<string>();

function eligiblePage() {
  return !/^\/(widget(?:\/|$)|api(?:\/|$)|mcp(?:\/|$)|\.lovable(?:\/|$))/.test(window.location.pathname);
}

/** Browser-only; listens for consent changes across tabs without loading any browser pixel. */
export function startOpenAIMeasurement() {
  return onConsentChange(() => { revision += 1; });
}

/** Called only from successful account creation / fresh OAuth sign-in handlers. */
export async function measureOpenAIRegistration(accountId: string): Promise<boolean> {
  if (!eligiblePage()) return false;
  if (attempted.has(accountId)) return false;
  attempted.add(accountId); // Reserve before async work; never replay a blocked signup.
  if (!(await canTrack("advertising"))) return false;
  const eventRevision = revision;
  try {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`startupbar:registration:${accountId}`));
    const eventId = `reg_${Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("")}`;
    const key = `startupbar:openai:${eventId}`;
    try { if (localStorage.getItem(key)) return false; } catch { /* Memory still deduplicates. */ }
    if (eventRevision !== revision || !(await canTrack("advertising"))) return false;
    // Server-side Conversions API: no browser SDK, so no automatic form matching.
    const { sent } = await reportOpenAIRegistration({ data: { eventId, sourceUrl: window.location.href } });
    if (!sent) return false;
    try {
      localStorage.setItem(key, JSON.stringify({ at: Date.now(), notice: NOTICE,
        permission: readChoice("advertising") ?? "outside-consent-regions", regionSource: "same-origin-trace" }));
    } catch { /* Storage is optional; the provider also receives a stable event ID. */ }
    return true;
  } catch { return false; } // Measurement must never interrupt signup.
}

export function refuseOpenAIMeasurement() {
  saveChoices({ advertising: "denied" });
  try {
    const previous = JSON.parse(localStorage.getItem("startupbar:openai:privacy") ?? "null") as unknown;
    localStorage.setItem("startupbar:openai:privacy", JSON.stringify({ choice: "denied", at: Date.now(), notice: NOTICE, previous }));
  } catch { /* saveChoices retains refusal in memory when storage is unavailable. */ }
}