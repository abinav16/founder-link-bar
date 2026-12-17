import { SUPPORTER_PRICE_USD } from "./supporter";

/** Lowest first-year charge that counts as paid: $999, or half that with the XMAS26 offer. */
export const SUPPORTER_MIN_PAID_CENTS = Math.floor((SUPPORTER_PRICE_USD * 100) / 2);

export function isPaidSupporterCharge(payment: { status?: string; currency?: string; total_amount?: number; subscription_id?: string }, subscriptionId: string) {
  return payment.status === "succeeded" && payment.currency === "USD" &&
    Number.isSafeInteger(payment.total_amount) && (payment.total_amount ?? 0) >= SUPPORTER_MIN_PAID_CENTS &&
    payment.subscription_id === subscriptionId;
}