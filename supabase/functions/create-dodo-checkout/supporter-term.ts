/** Dodo is the source of truth for the paid billing period. */
export function supporterTerm(subscription: {
  status?: string;
  next_billing_date?: string;
  cancel_at_next_billing_date?: boolean;
}, now = Date.now()): { until: string; cancelling: boolean } | null {
  if (subscription.status !== "active") return null;
  const end = Date.parse(subscription.next_billing_date ?? "");
  if (!Number.isFinite(end) || end <= now) return null;
  return { until: new Date(end).toISOString(), cancelling: subscription.cancel_at_next_billing_date === true };
}
/** Dodo moves the billing date a year ahead before the money arrives. When the
 * charge then fails, the subscription lands in one of these and the year was never paid. */
export function supporterUnpaid(status: string | undefined): boolean {
  return status === "on_hold" || status === "failed";
}
