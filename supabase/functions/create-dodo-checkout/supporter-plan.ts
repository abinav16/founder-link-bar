// What Supporter costs and how many can join. Shared by the checkout and the website.
export type SupporterPlanTerm = "monthly" | "yearly";

export const SUPPORTER_PRICES_USD: Record<SupporterPlanTerm, number> = { monthly: 19, yearly: 149 };

/** Supporters use views without showing the bar, so only a few can join at a time. */
export const SUPPORTER_SPOTS = 5;

export function supporterPlanTerm(value: unknown): SupporterPlanTerm | null {
  return value === "monthly" || value === "yearly" ? value : null;
}

/** Which plan a Dodo subscription is on: from the note we saved with it, else from how often it bills. */
export function subscriptionTerm(sub: { metadata?: { term?: unknown } | null; payment_frequency_interval?: string }): SupporterPlanTerm | null {
  const saved = supporterPlanTerm(sub.metadata?.term);
  if (saved) return saved;
  const every = String(sub.payment_frequency_interval ?? "").toLowerCase();
  return every === "month" ? "monthly" : every === "year" ? "yearly" : null;
}
