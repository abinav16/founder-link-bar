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
    <div>
      {prefs.status !== "active" && (
        <p className="mb-4 rounded-2xl bg-[oklch(0.955_0.004_250)] px-4 py-3.5 text-sm leading-relaxed text-foreground">
          {locked
            ? <>Our emails to this address come back, so we stopped sending them. Write to <a className="font-medium underline underline-offset-2" href="mailto:hello@startupbar.co">hello@startupbar.co</a> and we’ll fix it.</>
            : "You’ve unsubscribed from all of these. Turn one on and you’ll get only that one."}
        </p>
      )}
      <ul className="divide-y divide-black/8 overflow-hidden rounded-2xl border border-black/10 bg-white">
        {EMAIL_TOPICS.map(({ key, label, text }) => {
          const Icon = ICONS[key];
          return (
            <li key={key}>
              <label htmlFor={`email-${key}`} className={`flex items-center gap-4 px-4 py-4 transition-colors sm:px-5 ${locked ? "" : "cursor-pointer hover:bg-black/[0.02]"}`}>
                <span className="hidden size-10 shrink-0 items-center justify-center rounded-full bg-[oklch(0.955_0.004_250)] text-foreground sm:flex"><Icon aria-hidden="true" className="size-[18px]" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium text-foreground">{label}</span>
                  <span id={`email-${key}-text`} className="mt-0.5 block text-[13px] leading-relaxed text-muted-foreground">{text}</span>
                </span>
                <Switch className="data-[state=unchecked]:bg-black/15" id={`email-${key}`} aria-describedby={`email-${key}-text`} checked={prefs.choices[key]} disabled={locked || saving !== null} onCheckedChange={(on) => onToggle(key, on)} />
              </label>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 flex items-start gap-2.5 text-[13px] leading-relaxed text-muted-foreground">
        <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>Always sent: sign in codes, payment emails, and important updates about your startup, like approvals and warnings.</span>
      </p>
      {prefs.status === "active" && anyOn && (
        <button type="button" disabled={saving !== null} onClick={onStopAll} className="mt-5 inline-flex h-10 items-center rounded-full border border-black/10 px-5 text-sm font-medium text-foreground transition-colors hover:bg-black/[0.04] disabled:opacity-50">
          {saving === "all" ? "Unsubscribing…" : "Unsubscribe from all"}
        </button>
      )}
    </div>
  );
}
