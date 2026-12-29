import type { WantedProduct } from "../../supabase/functions/create-dodo-checkout/dodo-product";

// Shared prepaid weekly sponsorship rules. Views are analytics, never charges.
export const BANNER_WEEKLY_CENTS = 2000;
export const BANNER_MAX_WEEKS = 52;
export const BANNER_WEEK_PRESETS = [1, 4, 12, 26, 52] as const;
export const BANNER_EVERY_N_ROWS = 6;

export const BANNER_DESKTOP = { width: 1200, height: 200, label: "1200 × 200 px (6:1)" } as const;
export const BANNER_MOBILE = { width: 600, height: 300, label: "600 × 300 px (2:1)" } as const;

export function isValidWeeks(weeks: number): boolean {
  return Number.isInteger(weeks) && weeks >= 1 && weeks <= BANNER_MAX_WEEKS;
}

export function bannerTotalCents(weeks: number): number {
  if (!isValidWeeks(weeks)) return 0;
  return weeks * BANNER_WEEKLY_CENTS;
}

/** One week of banner ads as we sell it in Dodo. The buyer pays for as many as they book. */
export function bannerWeekProduct(): WantedProduct {
  return {
    name: "StartupBar banner ad (1 week)",
    description: "Your banner on StartupBar for one week, starting once it is approved.",
    tag: `banner_week_${BANNER_WEEKLY_CENTS}`,
    price: { type: "one_time_price", currency: "USD", price: BANNER_WEEKLY_CENTS, purchasing_power_parity: false, pay_what_you_want: false, tax_inclusive: false },
  };
}

/** The lowest amount that counts as paid is half, because the Christmas code takes 50% off. */
export function isVerifiedBannerPayment(payment: { status?: string; currency?: string; total_amount?: number; metadata?: { kind?: string; campaign_id?: string; user_id?: string; weeks?: string }; product_cart?: { product_id: string; quantity: number }[] }, campaign: { id: string; user_id: string; weeks: number }, productIds: readonly string[]): boolean {
  return payment.status === "succeeded" && payment.currency === "USD"
    && Number(payment.total_amount) >= bannerTotalCents(campaign.weeks) / 2 && isValidWeeks(campaign.weeks)
    && payment.metadata?.kind === "banner" && payment.metadata.campaign_id === campaign.id && payment.metadata.user_id === campaign.user_id
    && Boolean(payment.product_cart?.some((p) => productIds.includes(p.product_id) && (p.quantity === campaign.weeks || (p.quantity === 1 && payment.metadata?.weeks === String(campaign.weeks)))));
}

/** Aspect check with 5% tolerance and minimum size. */
export function fitsBannerSize(w: number, h: number, spec: { width: number; height: number }): boolean {
  if (w < spec.width || h < spec.height) return false;
  const want = spec.width / spec.height;
  return Math.abs(w / h - want) / want <= 0.05;
}

export function normalizeDestination(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:") return null;
    if (!u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}
