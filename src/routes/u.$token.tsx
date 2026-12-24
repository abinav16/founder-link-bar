import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { NewsAskCard } from "@/components/email/NewsAsk";
import { EmailChoices } from "@/components/email/EmailChoices";
import { NO_EMAILS, type EmailPreferences, type EmailTopic } from "@/lib/email-preferences";
import { unsubscribePost } from "@/lib/unsubscribe-request";

const title = "Your emails · StartupBar";
const description = "Choose which emails you get from StartupBar.";

export const Route = createFileRoute("/u/$token")({
  ssr: false,
  // The weekly email links here with ?news=1. Opening it only asks; mail scanners open links too.
  validateSearch: (s: Record<string, unknown>): { news?: 1 } => (s.news ? { news: 1 } : {}),
  // Gmail and Apple Mail press "unsubscribe" by posting to the link itself.
  server: { handlers: { POST: ({ request, params }) => unsubscribePost(request, params.token, {}) } },
  head: () => ({
    meta: [
      { name: "twitter:card", content: "summary" },
      { property: "og:type", content: "website" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { title },
      { name: "description", content: description },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: EmailLinkPage,
});

const REASONS = [
  ["too_many_emails", "Too many emails"],
  ["not_relevant", "Not relevant to me"],
  ["no_longer_interested", "No longer interested"],
  ["content_quality", "Not good enough"],
  ["never_signed_up", "I never signed up"],
  ["other", "Something else"],
] as const;

function EmailLinkPage() {
  const { token } = Route.useParams();
  const { news } = Route.useSearch();
  const [newsReply, setNewsReply] = useState<"yes" | "no" | null>(null);
  const endpoint = `/api/public/unsubscribe?token=${encodeURIComponent(token)}`;
  const [prefs, setPrefs] = useState<EmailPreferences | null>(null);
  const [problem, setProblem] = useState<"invalid" | "network" | null>(null);
  const [saving, setSaving] = useState<EmailTopic | "all" | null>(null);
  const [notice, setNotice] = useState("");
  const [justStopped, setJustStopped] = useState(false);
  const [thanked, setThanked] = useState(false);
  const [writing, setWriting] = useState(false);
  const [details, setDetails] = useState("");

  useEffect(() => {
    let current = true;
    setPrefs(null); setProblem(null);
    fetch(endpoint).then(async (res) => {
      if (!current) return;
      if (res.ok) setPrefs((await res.json()) as EmailPreferences);
      else setProblem(res.status === 404 || res.status === 400 ? "invalid" : "network");
    }).catch(() => { if (current) setProblem("network"); });
    return () => { current = false; };
  }, [endpoint]);

  const post = (body: object) => fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  async function save(what: EmailTopic | "all", shown: EmailPreferences, body: object): Promise<boolean> {
    const before = prefs;
    setSaving(what); setPrefs(shown); setNotice("");
    try {
      const res = await post(body);
      if (!res.ok) throw new Error();
      setPrefs((await res.json()) as EmailPreferences);
      setJustStopped(what === "all"); setThanked(false); setWriting(false); setDetails("");
      setNotice(what === "all" ? "Done. You’re unsubscribed from all of these." : "Saved.");
      return true;
    } catch {
      setPrefs(before);
      setNotice("That didn’t save. Please try again.");
      return false;
    } finally { setSaving(null); }
  }

  async function answerNews(yes: boolean) {
    if (!prefs) return;
    if (await save("news", { ...prefs, choices: { ...prefs.choices, news: yes } }, { action: "set", topic: "news", on: yes })) setNewsReply(yes ? "yes" : "no");
  }

  async function sendReason(reason: string) {
    setThanked(true);
    const res = await post({ action: "reason", reason, details }).catch(() => null);
    if (!res?.ok) { setThanked(false); setNotice("That didn’t send. Please try again."); }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-white text-foreground">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-5 sm:py-20">
        {problem ? (
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{problem === "invalid" ? "This link doesn’t work anymore" : "Something went wrong"}</h1>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground">
              {problem === "invalid"
                ? <>You can change your emails in <Link to="/account" search={{ tab: "emails" }} className="font-medium text-foreground underline underline-offset-2">your account</Link>, or reply to any of our emails and we’ll take you off the list.</>
                : "Please reload the page and try again."}
            </p>
          </div>
        ) : !prefs ? (
          <div aria-label="Loading your emails" className="h-[380px] animate-pulse rounded-3xl bg-[oklch(0.955_0.004_250)]" />
        ) : (
          <>
            {news && prefs.status === "active" && newsReply !== "no" && (newsReply === "yes" ? prefs.choices.news : saving === "news" || !prefs.choices.news) && (
              <div className="mb-10"><NewsAskCard said={newsReply} busy={saving !== null} onAnswer={(yes) => void answerNews(yes)} /></div>
            )}
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Your emails from us</h1>
            <p className="mb-8 mt-3 text-base leading-relaxed text-muted-foreground">Keep what’s useful for <span className="break-all font-medium text-foreground">{prefs.email}</span> and switch off the rest.</p>
            <div className="rounded-[28px] bg-[oklch(0.955_0.004_250)] p-3 sm:rounded-[32px] sm:p-5"><EmailChoices
              prefs={prefs}
              saving={saving}
              onToggle={(topic, on) => void save(topic, { ...prefs, status: "active", choices: { ...prefs.choices, [topic]: on } }, { action: "set", topic, on })}
              onStopAll={() => void save("all", { ...prefs, status: "stopped", choices: NO_EMAILS }, { action: "unsubscribe" })}
            /></div>
            <p aria-live="polite" className="mt-5 min-h-6 text-sm font-medium">{notice}</p>
            {justStopped && (
              <div className="mt-4 border-t border-black/10 pt-6">
                {thanked ? <p className="text-sm text-muted-foreground">Thank you. That helps us do better.</p> : (
                  <>
                    <p className="text-sm text-muted-foreground">If you have a second, what made you leave?</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {REASONS.map(([reason, label]) => (
                        <button key={reason} type="button" aria-expanded={reason === "other" ? writing : undefined} onClick={() => { if (reason === "other") setWriting(true); else void sendReason(reason); }} className={`h-10 rounded-full border px-4 text-sm transition-colors ${reason === "other" && writing ? "border-black bg-black text-white" : "border-black/10 hover:bg-black/[0.04]"}`}>{label}</button>
                      ))}
                    </div>
                    {writing && (
                      <form className="mt-4" onSubmit={(e) => { e.preventDefault(); void sendReason("other"); }}>
                        <textarea autoFocus aria-label="What made you leave?" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={500} rows={3} placeholder="Tell us in your own words" className="block w-full resize-y rounded-2xl border border-black/15 bg-white px-4 py-3 text-base outline-none placeholder:text-muted-foreground focus:border-black" />
                        <button type="submit" disabled={!details.trim()} className="mt-3 inline-flex h-10 items-center rounded-full bg-black px-5 text-sm font-medium text-white transition-opacity disabled:opacity-40">Send</button>
                      </form>
                    )}
                  </>
                )}
              </div>
            )}
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
