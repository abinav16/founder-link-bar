import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { StartupFavicon } from "@/components/StartupFavicon";
import { detectInAppBrowser } from "@/components/EmailSnippetHandoff";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { trackFunnel } from "@/lib/funnel";

const RESEND_SECONDS = 60;

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where Google and the emailed link bring the founder back to. */
  next: string;
  name: string;
  url: string;
  desc: string;
  /** Used outside the application: own wording and picture, and no apply funnel events. */
  title?: string;
  sub?: string;
  art?: string;
  trackApply?: boolean;
  /** Supporters don't need the bar, so the last step is different. */
  noBar?: boolean;
};

/**
 * Sign in without leaving the application. One flow for new and returning
 * founders: Google, or an emailed code. The apply page watches the session, so
 * this only has to create one.
 */
export function ApplySignIn({ open, onOpenChange, next, name, url, desc, title, sub, art, trackApply = true, noBar = false }: Props) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [view, setView] = useState<"start" | "code">("start");
  const [busy, setBusy] = useState<"google" | "email" | "code" | null>(null);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);
  const [inApp, setInApp] = useState<string | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const startup = name.trim();
  const track = (moment: "auth_google" | "auth_email_sent" | "auth_code_failed") => { if (trackApply) trackFunnel("apply_step", { moment, name, url }); };
  const callback = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  useEffect(() => { setInApp(detectInAppBrowser(navigator.userAgent)); }, []);
  useEffect(() => { if (view === "code") codeRef.current?.focus(); }, [view]);
  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setTimeout(() => setWait((n) => n - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);

  async function google() {
    setError("");
    setBusy("google");
    track("auth_google");
    try {
      sessionStorage.setItem("startupbar:auth-next", next);
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: callback() });
      if (result.redirected) return;
      if (result.error) setError("Google sign in didn't finish. Try again, or use your email.");
    } catch {
      setError("Google sign in didn't finish. Try again, or use your email.");
    }
    setBusy(null);
  }

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    if (busy) return;
    setError("");
    setBusy("email");
    try {
      const { error: err } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: callback() } });
      if (err) {
        setError(err.status === 429 ? "We just sent you an email. Wait a minute, then try again." : "We couldn't send that email. Check the address and try again.");
      } else {
        track("auth_email_sent");
        setCode("");
        setView("code");
        setWait(RESEND_SECONDS);
      }
    } catch {
      setError("We couldn't send that email. Check your connection and try again.");
    }
    setBusy(null);
  }

  async function checkCode(e: React.FormEvent) {
    e.preventDefault();
    if (busy || code.length < 6) return;
    setError("");
    setBusy("code");
    try {
      const { error: err } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: "email" });
      if (err) {
        track("auth_code_failed");
        setError("That code didn't work. Check it, or send a new one.");
      }
    } catch {
      setError("We couldn't check that code. Check your connection and try again.");
    }
    setBusy(null);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="asi gap-0 p-0">
        <div className="asi-stage" aria-hidden="true">
          <div className="asi-window">
            {art ? <img className="asi-art" src={art} alt="" /> : <div className="asi-bar">
              <b>STARTUPBAR</b>
              <span>
                {url.trim() ? <StartupFavicon url={url} name={startup} size={18} /> : <i />}
                <strong>{startup || "Your startup"}</strong>
                <em>{desc.trim() || "Your one liner goes here"}</em>
              </span>
            </div>}
            <div className="asi-lines"><i /><i /><i /></div>
          </div>
        </div>

        {view === "start" ? (
          <div className="asi-body" key="start">
            <DialogTitle className="asi-title">{title ?? (startup ? `Save ${startup} with a free account` : "Sign in to StartupBar")}</DialogTitle>
            <DialogDescription className="asi-sub">
              {sub ?? (startup ? "Your account is where you see your views and clicks. No card needed to sign in." : "New here? The same buttons create your account.")}
            </DialogDescription>

            {startup && !title && (
              <ol className="asi-steps" aria-label="What’s left">
                <li className="is-done"><i><Check aria-hidden="true" /></i>Details</li>
                <li aria-current="step"><i>2</i>Sign in</li>
                <li><i>3</i>{noBar ? "Submit" : "Add one line"}</li>
              </ol>
            )}

            {inApp ? (
              <p className="asi-note">Google sign in doesn't work inside the {inApp} app. Use your email below.</p>
            ) : (
              <>
                <button type="button" className="asi-google" onClick={google} disabled={!!busy}>
                  <span>{busy === "google" ? <Loader2 className="animate-spin" /> : <GoogleMark />}</span>
                  Continue with Google
                </button>
                <div className="asi-or"><span>or use your email</span></div>
              </>
            )}

            <form className="asi-field" onSubmit={sendCode}>
              <input
                type="email" required autoComplete="email" inputMode="email" aria-label="Email address"
                placeholder="you@startup.com" value={email} onChange={(e) => setEmail(e.target.value)}
              />
              <button type="submit" disabled={!!busy} aria-label="Email me a code">
                {busy === "email" ? <Loader2 className="animate-spin" /> : <ArrowRight />}
              </button>
            </form>
            {error && <p className="asi-error" role="alert">{error}</p>}
            <p className="asi-foot">No password needed. <Link to="/privacy" target="_blank">Privacy</Link></p>
          </div>
        ) : (
          <div className="asi-body" key="code">
            <DialogTitle className="asi-title">Check your email</DialogTitle>
            <DialogDescription className="asi-sub">
              We sent a code to <strong>{email.trim()}</strong>. Enter it here, or tap the button in the email.
            </DialogDescription>
            <form onSubmit={checkCode}>
              <input
                ref={codeRef} className="asi-code" aria-label="Code from your email" inputMode="numeric" autoComplete="one-time-code"
                maxLength={10} placeholder="Your code" value={code}
                onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setError(""); }}
              />
              {error && <p className="asi-error" role="alert">{error}</p>}
              <button type="submit" className="asi-submit" disabled={!!busy || code.length < 6}>
                {busy === "code" ? <Loader2 className="animate-spin" /> : "Continue"}
              </button>
            </form>
            <div className="asi-again">
              <button type="button" onClick={() => { setView("start"); setError(""); }}><ArrowLeft aria-hidden="true" />Change email</button>
              <button type="button" onClick={() => sendCode()} disabled={wait > 0 || !!busy}>{wait > 0 ? `Send again in ${wait}s` : "Send again"}</button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
