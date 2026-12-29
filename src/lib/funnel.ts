// Lightweight apply-funnel breadcrumbs. Without these, an abandoned
// application is invisible: we only ever learn about people who finish.
import { supabase } from "@/integrations/supabase/client";
import { barVisit } from "@/lib/bar-visit";
import { sourceHost, type LeaveReason } from "@/lib/sign-in-step";

export type FunnelEvent = "apply_opened" | "apply_step";

// Sign in moments are stored as apply_step rows with no step number: the
// database only accepts known event names, and step counts must stay clean.
export type FunnelMoment = "continue_pressed" | "auth_opened" | "auth_google" | "auth_email_sent" | "auth_code_failed" | "auth_done" | "auth_closed" | "auth_reason" | "auth_reminder" | "auth_offer";

export function trackFunnel(event: FunnelEvent, data?: { step?: number; moment?: FunnelMoment; reason?: LeaveReason; name?: string; url?: string }) {
  if (typeof window === "undefined") return;
  try {
    // One event per session per (event, step) so a re-render or a back-and-
    // forth between steps doesn't inflate the numbers.
    const key = `sb_funnel_${event}_${data?.moment ?? data?.step ?? ""}${data?.reason ? `_${data.reason}` : ""}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    // ignore storage failures and still send once
  }

  // Attach the session bearer when signed in so the server can record WHICH
  // founder reached a step — that's what makes "reached step 2, never
  // installed" an emailable audience instead of an anonymous count.
  void (async () => {
    let token: string | undefined;
    try {
      const { data: s } = await supabase.auth.getSession();
      token = s.session?.access_token;
    } catch {
      // anonymous visitor
    }
    fetch("/api/public/track/funnel", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ event, ...data, source: sourceHost(document.referrer), bar: barVisit() }),
      keepalive: true,
    }).catch(() => {});
  })();
}
