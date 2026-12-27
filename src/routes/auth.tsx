import { SiteHeader } from "@/components/SiteHeader";
import { isAssistantConnect, oauthReturnPath } from "@/lib/oauth-return-path";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Loader2, MailCheck } from "lucide-react";
import { AuthCity } from "@/components/AuthCity";
import { PasswordField } from "@/components/PasswordField";
import { measureOpenAIRegistration } from "@/lib/openai-measurement";
import { isNewEmailRegistration } from "@/lib/openai-registration";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { name: "twitter:card", content: "summary" },
      { property: "og:type", content: "website" },
      { title: "Sign in — StartupBar" },
      { name: "description", content: "Sign in or create your StartupBar account to manage your startup, track impressions, and join the founder traffic exchange." },
      { property: "og:title", content: "Sign in — StartupBar" },
      { property: "og:description", content: "Sign in or create your StartupBar account to join the founder traffic exchange." },
      { property: "og:url", content: "https://startupbar.co/auth" },
      { name: "robots", content: "noindex" },
    ],
    links: [{ rel: "canonical", href: "https://startupbar.co/auth" }],
  }),
  component: AuthPage,
});

const TITLES = {
  signin: ["Welcome back", "Sign in to see your visitors, views and clicks."],
  signup: ["Join the network", "Create your account, then list your startup for free."],
  forgot: ["Reset password", "Enter your email and we'll send you a link to set a new one."],
  code: ["Check your email", ""],
} as const;
/** Someone who came from Claude or another assistant only wants to finish connecting it. */
const CONNECT_TITLES = {
  ...TITLES,
  signin: ["Connect StartupBar to your AI assistant", "Continue with Google or your email. New here? We’ll make your free account, then take you straight back."],
  signup: ["Create your free account", "Then we’ll take you straight back to connect your assistant."],
} as const;
const RESEND_SECONDS = 60;

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<keyof typeof TITLES>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [resetSentTo, setResetSentTo] = useState("");
  const [linkExpired, setLinkExpired] = useState(false);
  const [byCode, setByCode] = useState(false);
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setTimeout(() => setWait((n) => n - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);

  function returnPath(): string {
    if (typeof window === "undefined") return "/dashboard";
    return oauthReturnPath(new URLSearchParams(window.location.search).get("next") ?? sessionStorage.getItem("startupbar:auth-next") ?? "/dashboard");
  }
  function consumeNext(): string {
    const next = returnPath();
    sessionStorage.removeItem("startupbar:auth-next");
    return next;
  }

  useEffect(() => { supabase.auth.getUser().then(({ data }) => { if (data.user) navigate({ to: consumeNext() }); }); }, [navigate]);

  // One emailed code both signs in and creates an account, so new people have nothing to choose.
  useEffect(() => { if (isAssistantConnect(returnPath())) { setConnecting(true); setByCode(true); } }, []);

  // A reset link that is too old, or was already used, lands here.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("reset") !== "expired") return;
    setLinkExpired(true); setMode("forgot");
  }, []);

  /** The same emailed code the application uses. It signs in, or creates the account if there is none. */
  async function sendCode() {
    const { error } = await supabase.auth.signInWithOtp({ email, options: {
      emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(returnPath())}`,
      ...(mode === "signup" && name ? { data: { full_name: name } } : {}),
    } });
    if (error) throw new Error(error.status === 429 ? "We just sent you an email. Wait a minute, then try again." : "We couldn't send that email. Check the address and try again.");
    setCode(""); setWait(RESEND_SECONDS); setMode("code");
  }

  async function resend() {
    setLoading(true);
    try { await sendCode(); toast.success("A new code is on its way."); }
    catch (err: unknown) { toast.error(err instanceof Error ? err.message : "Something went wrong"); }
    finally { setLoading(false); }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true);
    try {
      if (mode === "code") {
        const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
        if (error) throw new Error("That code didn't work. Check it, or send a new one.");
        navigate({ to: consumeNext() });
      } else if (byCode && mode !== "forgot") {
        await sendCode();
      } else if (mode === "signup") {
        const redirectPath = returnPath();
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectPath)}`, data: { full_name: name } } });
        if (error) throw error;
        if (data.session && data.user && isNewEmailRegistration(data.user)) void measureOpenAIRegistration(data.user.id);
        // Welcome email fires from the root onAuthStateChange on first
        // SIGNED_IN — signUp() has no session yet when email confirmation
        // is on, so send-email would reject the token-less request.

        if (data.session) { navigate({ to: consumeNext() }); return; }
        setSentTo(email); setPassword(""); setMode("signin");
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset-password")}` });
        if (error) throw error;
        setLinkExpired(false); setResetSentTo(email);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: consumeNext() });
      }
    } catch (err: unknown) { toast.error(err instanceof Error ? err.message : "Something went wrong"); }
    finally { setLoading(false); }
  }

  const titles = connecting ? CONNECT_TITLES : TITLES;
  const submitLabel = mode === "code" ? "Continue"
    : mode === "forgot" ? (resetSentTo ? "Send it again" : "Send reset link")
    : byCode ? "Email me a code"
    : mode === "signin" ? "Sign in" : "Create account";

  return (
    <div>
      <SiteHeader hideJoin={connecting} />
      <div className="au">
        <main className="au-side">
          <div className="au-form" key={mode}>
            <h1 className={connecting && mode === "signin" ? "is-long" : undefined}>{titles[mode][0]}</h1>
            <p className="au-sub">{mode === "code" ? <>We sent a code to <strong>{email}</strong>. Enter it here, or tap the button in the email.</> : titles[mode][1]}</p>

            {sentTo && mode === "signin" && (
              <p className="au-sent" role="status"><MailCheck aria-hidden="true" /><span>We sent a link to <strong>{sentTo}</strong>. Open it to finish creating your account.</span></p>
            )}

            {mode === "forgot" && linkExpired && <p className="au-sent" role="status"><span>That link has expired or was already used. Send yourself a new one here.</span></p>}
            {mode === "forgot" && resetSentTo && (
              <p className="au-sent" role="status"><MailCheck aria-hidden="true" /><span>If <strong>{resetSentTo}</strong> has an account, a reset link is on its way. Check your spam folder too.</span></p>
            )}

            {(mode === "signin" || mode === "signup") && <><button
              type="button"
              className="au-google"
            onClick={async () => {
              setLoading(true);
              const redirectPath = returnPath();
              sessionStorage.setItem("startupbar:auth-next", redirectPath);
              const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectPath)}` });
              if (result.error) { toast.error(result.error.message); setLoading(false); return; }
              if (result.redirected) return;
              navigate({ to: consumeNext() });
            }}
            disabled={loading}
            >
              <span>
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
              </span>
              Continue with Google
            </button>

            <div className="au-or"><span>or use your email</span></div>
            <div className="au-ways" role="group" aria-label="How to sign in with your email">
              <button type="button" aria-pressed={!byCode} onClick={() => setByCode(false)}>Password</button>
              <button type="button" aria-pressed={byCode} onClick={() => setByCode(true)}>One-time code</button>
            </div></>}

            <form onSubmit={onSubmit} className={mode === "forgot" || mode === "code" ? "au-alone" : undefined}>
              {mode === "signup" && (
                <label>Your name
                  <input type="text" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
                </label>
              )}
              {mode === "code" ? (
                <label>Your code
                  <input className="au-code" required autoFocus inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={10} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
                </label>
              ) : (
                <label>Email
                  <input type="email" required autoComplete="email" placeholder="you@startup.com" value={email} onChange={(e) => setEmail(e.target.value.trim())} />
                </label>
              )}
              {(mode === "signin" || mode === "signup") && !byCode && (
                <PasswordField label="Password" value={password} onChange={setPassword} isNew={mode === "signup"} aside={mode === "signin" && <button type="button" onClick={() => setMode("forgot")}>Forgot password?</button>} />
              )}
              <button type="submit" className="au-submit" disabled={loading}>
                {loading ? <Loader2 className="animate-spin" aria-label="Please wait" /> : <>{submitLabel}<ArrowRight aria-hidden="true" /></>}
              </button>
            </form>

            {mode === "code" ? (
              <div className="au-again">
                <button type="button" onClick={() => setMode("signin")}><ArrowLeft aria-hidden="true" />Change email</button>
                <button type="button" onClick={resend} disabled={wait > 0 || loading}>{wait > 0 ? `Send again in ${wait}s` : "Send again"}</button>
              </div>
            ) : connecting && byCode && mode === "signin" ? null : (
              <p className="au-switch">
                {mode === "signin" ? "New to StartupBar?" : mode === "signup" ? "Already have an account?" : "Remembered it?"}{" "}
                <button type="button" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>{mode === "signin" ? "Create an account" : "Sign in"}</button>
              </p>
            )}
          </div>
          <p className="au-foot"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></p>
        </main>
        <AuthCity />
      </div>
    </div>
  );
}
