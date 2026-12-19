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
    <section className="acx-stage">
      <header className="acx-stage-head">
        <h2>Choose your emails</h2>
        <p>{prefs ? <>We send them to <strong>{prefs.email}</strong></> : "Switch on only what’s useful to you."}</p>
      </header>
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
        <div className="acx-cell acx-none">
          <p>We couldn’t load your email settings.</p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="dbx-ghost">Try again</button>
        </div>
      ) : (
        <div aria-label="Loading your email settings" className="acx-loading" />
      )}
    </section>
  );
}
