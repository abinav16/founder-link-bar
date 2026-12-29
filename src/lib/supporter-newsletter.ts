import { SUPPORTER_PRICES_USD } from "./supporter";

/** The newsletter spot comes with the yearly plan. Lowest charge that proves it: the year, or half of it with XMAS26. A month is far below. */
export const SUPPORTER_MIN_PAID_CENTS = Math.floor((SUPPORTER_PRICES_USD.yearly * 100) / 2);

export function isPaidSupporterCharge(payment: { status?: string; currency?: string; total_amount?: number; subscription_id?: string }, subscriptionId: string) {
  return payment.status === "succeeded" && payment.currency === "USD" &&
    Number.isSafeInteger(payment.total_amount) && (payment.total_amount ?? 0) >= SUPPORTER_MIN_PAID_CENTS &&
    payment.subscription_id === subscriptionId;
}