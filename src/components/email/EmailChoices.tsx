import { BarChart3, BellRing, LockKeyhole, Newspaper } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { EMAIL_TOPICS, type EmailPreferences, type EmailTopic } from "@/lib/email-preferences";

const ICONS = { weekly_stats: BarChart3, bar_alerts: BellRing, news: Newspaper } as const;

type Props = {
  prefs: EmailPreferences;
  /** The switch being saved, or "all" while unsubscribing. */
  saving: EmailTopic | "all" | null;
  onToggle: (topic: EmailTopic, on: boolean) => void;
  onStopAll: () => void;
};

/** The one list of optional emails, shared by account settings and the link in every email. */
export function EmailChoices({ prefs, saving, onToggle, onStopAll }: Props) {
  const locked = prefs.status === "undeliverable";
  const anyOn = EMAIL_TOPICS.some((t) => prefs.choices[t.key]);
  return (
    <div className="emc">
      {prefs.status !== "active" && (
        <p className="emc-state">
          {locked
            ? <>Our emails to this address come back, so we stopped sending them. Write to <a href="mailto:hello@startupbar.co">hello@startupbar.co</a> and we’ll fix it.</>
            : "You’ve unsubscribed from all of these. Turn one on and you’ll get only that one."}
        </p>
      )}
      <ul>
        {EMAIL_TOPICS.map(({ key, label, text }) => {
          const Icon = ICONS[key];
          return (
            <li key={key}>
              <label htmlFor={`email-${key}`} data-on={prefs.choices[key]} data-locked={locked}>
                <i><Icon aria-hidden="true" /></i>
                <span><strong>{label}</strong><small id={`email-${key}-text`}>{text}</small></span>
                <Switch className="data-[state=unchecked]:bg-black/15" id={`email-${key}`} aria-describedby={`email-${key}-text`} checked={prefs.choices[key]} disabled={locked || saving !== null} onCheckedChange={(on) => onToggle(key, on)} />
              </label>
            </li>
          );
        })}
      </ul>
      <footer>
        <p><LockKeyhole aria-hidden="true" /><span>Always sent: sign in codes, payment emails, and important updates about your startup, like approvals and warnings.</span></p>
        {prefs.status === "active" && anyOn && (
          <button type="button" disabled={saving !== null} onClick={onStopAll}>{saving === "all" ? "Unsubscribing…" : "Unsubscribe from all"}</button>
        )}
      </footer>
    </div>
  );
}
