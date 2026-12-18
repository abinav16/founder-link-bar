import { supabase } from "@/integrations/supabase/client";

export type InstallCheckStatus =
  | "idle" | "checking" | "live" | "csp-img"
  | "csp" | "csp-frame" | "not-found" | "commented" | "track" | "wrong-id" | "error";

export interface InstallCheck {
  status: InstallCheckStatus;
  message: string;
  /** What to do, when the usual advice for this status does not fit. */
  help?: string;
}

export const IDLE_CHECK: InstallCheck = { status: "idle", message: "" };

/** The bar is on the site and visitors can see it. */
export const barIsLive = (status: InstallCheckStatus) => status === "live" || status === "csp-img";

type VerifyResponse = {
  installed?: boolean; trackMode?: boolean; cspBlocked?: boolean; cspFrameBlocked?: boolean; cspImgBlocked?: boolean;
  commentedOut?: boolean; idMismatch?: boolean; consentBlocked?: boolean; consentVendor?: string | null; error?: string;
};

/** Turns the raw site check into one state, so every page explains a problem the same way. */
export function readInstallCheck(r: VerifyResponse, supporter = false): InstallCheck {
  if (!r.installed) {
    if (r.error) return { status: "error", message: r.error };
    return r.commentedOut
      ? { status: "commented", message: "Your code is there, but it's switched off" }
      : { status: "not-found", message: "We couldn't find the code yet" };
  }
  if (r.idMismatch) return { status: "wrong-id", message: "This code belongs to another startup" };
  if (r.trackMode && !supporter) return { status: "track", message: "This code keeps the bar hidden" };
  if (r.cspFrameBlocked && !supporter) return { status: "csp-frame", message: "Your site's security settings block the bar" };
  if (r.cspBlocked) return { status: "csp", message: "Your site's security settings block the code" };
  if (r.cspImgBlocked && !supporter) return { status: "csp-img", message: "The bar is live, but logos may not show" };
  return {
    status: "live",
    message: r.consentBlocked
      ? `We found it. ${r.consentVendor ?? "Your cookie banner"} shows it only after visitors accept cookies.`
      : "We found it. The bar is running on your site.",
  };
}

export async function runInstallCheck(url: string, { startupId, supporter = false, page }: { startupId?: string; supporter?: boolean; page?: string | null } = {}): Promise<InstallCheck> {
  try {
    let token = (await supabase.auth.getSession()).data.session?.access_token;
    // getSession() can race with hydration on hard refresh; getUser()
    // awaits it and yields a real session if there is one.
    if (!token) {
      const { data } = await supabase.auth.getUser();
      if (data.user) token = (await supabase.auth.getSession()).data.session?.access_token;
    }
    const query = new URLSearchParams({ url: url.trim() });
    if (startupId) query.set("id", startupId);
    if (page) query.set("page", page);
    const res = await fetch(`/api/public/verify-install?${query}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (res.status === 401) return { status: "error", message: "We couldn't check just now", help: "Your sign in may have run out. Sign in again, then check once more." };
    return readInstallCheck(await res.json(), supporter);
  } catch {
    return { status: "error", message: "We couldn't run the check", help: "Look at your internet connection, then try again." };
  }
}
