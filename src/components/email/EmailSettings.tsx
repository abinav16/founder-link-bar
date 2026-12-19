import { useEffect, useState } from "react";
import { toast } from "sonner";
import { EmailChoices } from "./EmailChoices";
import { EMAIL_TOPICS, NO_EMAILS, type EmailPreferences, type EmailTopic } from "@/lib/email-preferences";
import { getMyEmailPreferences, setMyEmailTopic, stopMyEmails } from "@/lib/email-preferences.functions";

/** Account settings: every switch saves the moment it is pressed. */
export function EmailSettings() {
  const [prefs, setPrefs] = useState<EmailPreferences | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState<EmailTopic | "all" | null>(null);

  useEffect(() => {
    let current = true;
    setFailed(false);
    getMyEmailPreferences().then((p) => { if (current) setPrefs(p); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [attempt]);

  async function save(what: EmailTopic | "all", shown: EmailPreferences, run: () => Promise<EmailPreferences>, done: string) {
    const before = prefs;
    setSaving(what);
    setPrefs(shown);
    try { setPrefs(await run()); toast.success(done); }
    catch { setPrefs(before); toast.error("That didn’t save. Please try again."); }
    finally { setSaving(null); }
  }

  return (
    <section className="rounded-2xl border border-black/10 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6">
      <div className="mb-5 border-b border-black/10 pb-4">
        <h2 className="text-base font-semibold tracking-tight text-foreground">Emails</h2>
        <p className="mt-1 text-[13px] text-muted-foreground">{prefs ? <>Choose what we send to <span className="break-all font-medium text-foreground">{prefs.email}</span>.</> : "Choose what we send you."}</p>
      </div>
      {prefs ? (
        <EmailChoices
          prefs={prefs}
          saving={saving}
          onToggle={(topic, on) => void save(
            topic,
            { ...prefs, status: "active", choices: { ...prefs.choices, [topic]: on } },
            () => setMyEmailTopic({ data: { topic, on, source: "account" } }),
            `${EMAIL_TOPICS.find((t) => t.key === topic)!.label} ${on ? "on" : "off"}`,
          )}
          onStopAll={() => void save("all", { ...prefs, status: "stopped", choices: NO_EMAILS }, () => stopMyEmails(), "You’re unsubscribed from all of these")}
        />
      ) : failed ? (
        <div className="py-6 text-center">
          <p className="text-sm text-foreground">We couldn’t load your email settings.</p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="mt-3 inline-flex h-10 items-center rounded-full border border-black/10 px-5 text-sm font-medium text-foreground hover:bg-black/[0.04]">Try again</button>
        </div>
      ) : (
        <div aria-label="Loading your email settings" className="h-[250px] animate-pulse rounded-2xl bg-[oklch(0.955_0.004_250)]" />
      )}
    </section>
  );
}
