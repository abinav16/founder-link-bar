export const EMAIL_TOPICS = [
  { key: "weekly_stats", label: "Weekly stats", text: "Your views, clicks and rank, once a week." },
  { key: "bar_alerts", label: "Bar alerts", text: "A note if your bar goes missing, or if you applied and it isn’t on your site yet." },
  { key: "news", label: "News from StartupBar", text: "New features, offers and founder stories, now and then." },
] as const;

export type EmailTopic = (typeof EMAIL_TOPICS)[number]["key"];
export type EmailChoices = Record<EmailTopic, boolean>;
/** "stopped": unsubscribed from everything. "undeliverable": their address bounced or reported us. */
export type EmailStatus = "active" | "stopped" | "undeliverable";
/** newsAnswered: they already said yes or no to news, so we never ask again. */
export type EmailPreferences = { email: string; status: EmailStatus; choices: EmailChoices; newsAnswered: boolean };
export type ConsentSource = "apply" | "account" | "email_link";

/** News is opt in, so it is never on until someone turns it on. */
export const DEFAULT_CHOICES: EmailChoices = { weekly_stats: true, bar_alerts: true, news: false };
export const NO_EMAILS: EmailChoices = { weekly_stats: false, bar_alerts: false, news: false };

export const shouldAskNews = (p: EmailPreferences) => p.status === "active" && !p.choices.news && !p.newsAnswered;

export const isEmailTopic = (v: unknown): v is EmailTopic => EMAIL_TOPICS.some((t) => t.key === v);
