export type SupporterDiscount = { type?: string; amount?: number; cycles_remaining?: number | null };

/**
 * What Dodo will charge at the next Supporter payment, in USD. A discount only
 * counts while Dodo says it has payments left (no number means no limit).
 * Returns null when there is a kind of discount we can't work out.
 * `thenFull` is true when the payment after this one goes back to the full price.
 */
export function nextSupporterPaymentUsd(fullYearUsd: number, discounts: SupporterDiscount[] | null | undefined): { usd: number; thenFull: boolean } | null {
  let price = fullYearUsd;
  const live = (discounts ?? []).filter((d) => d.cycles_remaining !== 0);
  for (const d of live) {
    if (d.type !== "percentage" || typeof d.amount !== "number") return null;
    price *= 1 - d.amount / 10_000; // basis points: 5000 is 50%
  }
  return { usd: Math.round(price * 100) / 100, thenFull: live.length > 0 && live.every((d) => d.cycles_remaining === 1) };
}
