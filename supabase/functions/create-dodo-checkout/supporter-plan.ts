// What Supporter costs. Shared by the checkout and the website.
export type SupporterPlanTerm = "monthly" | "yearly";

export const SUPPORTER_PRICES_USD: Record<SupporterPlanTerm, number> = { monthly: 19, yearly: 149 };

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
