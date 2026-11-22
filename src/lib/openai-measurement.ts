import { reportOpenAIRegistration } from "./openai-conversion.functions";
import { canTrack, onConsentChange, readChoice, saveChoices } from "./consent";

export const OPENAI_PIXEL_ID = "7tBzEkRDj3GF2syxMLm9FB";
const SDK_URL = "https://bzrcdn.openai.com/sdk/oaiq.min.js";
const CONFIG_URL = `https://bzrcdn.openai.com/pixel-config/v1/${OPENAI_PIXEL_ID}.json`;
const NOTICE = "openai-measurement-2026-11-22";

type PixelQueue = ((...args: unknown[]) => void) & { q?: unknown[][] };
declare global { interface Window { oaiq?: PixelQueue } }

let loading: Promise<boolean> | undefined;
let initialized = false;
let revision = 0;
const attempted = new Set<string>();

function eligiblePage() {
  return !/^\/(widget(?:\/|$)|api(?:\/|$)|mcp(?:\/|$)|\.lovable(?:\/|$))/.test(window.location.pathname);
}

async function loadPixel(): Promise<boolean> {
  if (!(await canTrack("advertising")) || !eligiblePage()) return false;
  if (initialized) return true;
  if (loading) return loading;
  const started = revision;
  loading = (async () => {
    try {
      // OpenAI controls automatic matching remotely, not through an init option.
      // Do not load a pixel configured to scrape customer information.
      const response = await fetch(CONFIG_URL, { credentials: "omit", signal: AbortSignal.timeout(3000) });
      if (!response.ok) return false;
      const config: unknown = await response.json();
      if (!config || typeof config !== "object" || !("automatic_advanced_matching_enabled" in config)
        || config.automatic_advanced_matching_enabled !== false) return false;
      if (started !== revision || !(await canTrack("advertising"))) return false;
      const queue: PixelQueue = (...args) => { (queue.q ??= []).push(args); };
      window.oaiq ??= queue;
      window.oaiq("consent", true);
      window.oaiq("init", { pixelId: OPENAI_PIXEL_ID });
      const ready = await new Promise<boolean>((resolve) => {
        const script = document.createElement("script");
        script.src = SDK_URL;
        script.async = true;
        script.dataset["startupbarPixel"] = "openai";
        script.referrerPolicy = "strict-origin";
        const timeout = window.setTimeout(() => { script.remove(); resolve(false); }, 5000);
        script.onload = () => { window.clearTimeout(timeout); resolve(true); };
        script.onerror = () => { window.clearTimeout(timeout); script.remove(); resolve(false); };
        document.head.appendChild(script);
      });
      initialized = ready;
      if (started !== revision || !(await canTrack("advertising"))) {
        window.oaiq?.("consent", false);
        return false;
      }
      return ready;
    } catch { return false; }
  })();
  const result = await loading;
  loading = undefined;
  return result;
}

/** Browser-only; mounted once from the existing root effect. No page-view events. */
export function startOpenAIMeasurement() {
  const update = () => {
    revision += 1;
    if (readChoice("advertising") === "denied") {
      // Clear SDK buffers immediately; denial also reaches other open tabs.
      window.oaiq?.("consent", false);
    } else {
      void canTrack("advertising").then((allowed) => {
        if (allowed) {
          if (initialized) window.oaiq?.("consent", true);
          else void loadPixel();
        }
      });
    }
  };
  const unsubscribe = onConsentChange(update);
  void loadPixel();
  return unsubscribe;
}

/** Called only from successful account creation / fresh OAuth sign-in handlers. */
export async function measureOpenAIRegistration(accountId: string): Promise<boolean> {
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