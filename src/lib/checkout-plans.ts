// Pricing rules for the /apply plan picker. Pure and browser-safe.
import { parseNewsletterDate } from "./newsletter-slots";
import { isChristmasSeason } from "./season";
import { SUPPORTER_PRICES_USD, supporterPlanTerm, type SupporterPlanTerm } from "./supporter";

export type ClickPack = { clicks: number; priceUsd: number; popular?: boolean };

export const CLICK_PACKS: ClickPack[] = [
  { clicks: 100, priceUsd: 49 },
  { clicks: 250, priceUsd: 99 },
  { clicks: 500, priceUsd: 179, popular: true },
  { clicks: 1000, priceUsd: 299 },
];

/** Newsletter sponsor spot: price per founder on the list, USD. */
export const NEWSLETTER_PRICE_PER_FOUNDER_USD = 0.25;

export type CheckoutPlan = {
  base: "free" | "clicks" | "supporter";
  clicks?: number;
  /** Supporter only: how often it is paid. Monthly when missing. */
  term?: SupporterPlanTerm;
  newsletter?: boolean;
  newsletterDate?: string;
};

export const DEFAULT_PLAN: CheckoutPlan = { base: "free" };

/**
 * Christmas offer: half price on every click pack until 1 January.
 * Dodo charges its own product prices, so the XMAS26 code (50% off, limited
 * to the click products) must exist in the Dodo dashboard; checkout applies it.
 */
export const XMAS_OFFER = { code: "XMAS26", pct: 50 } as const;
export function clickOfferActive(d = new Date()) {
  return isChristmasSeason(d);
}

/** Any full price in USD, after the running offer (rounded to the cent). */
export function offerUsd(full: number, d = new Date()): number {
  return clickOfferActive(d) ? Math.round(full * (100 - XMAS_OFFER.pct)) / 100 : full;
}
/** Per-founder newsletter price as text, exact (half of $0.25 is $0.125). */
export function perFounderLabel(d = new Date()): string {
  const v = clickOfferActive(d) ? (NEWSLETTER_PRICE_PER_FOUNDER_USD * (100 - XMAS_OFFER.pct)) / 100 : NEWSLETTER_PRICE_PER_FOUNDER_USD;
  return `$${v.toFixed(Math.round(v * 1000) % 10 ? 3 : 2)}`;
}

/** The same for an amount in cents. */
export function offerCents(full: number, d = new Date()): number {
  return clickOfferActive(d) ? Math.round((full * (100 - XMAS_OFFER.pct)) / 100) : full;
}

/** What a pack costs today, after any running offer. */
export function packPriceUsd(pack: ClickPack, d = new Date()): number {
  return offerUsd(pack.priceUsd, d);
}

/** Supporter price in words: the first payment carries the offer, renewals never do. */
export function supporterPrice(term: SupporterPlanTerm, d = new Date()): string {
  const full = SUPPORTER_PRICES_USD[term], first = offerUsd(full, d), every = term === "monthly" ? "month" : "year";
  return first === full ? `${usd(full)}/${every}` : `${usd(first)} for your first ${every}, then ${usd(full)}/${every}`;
}
/** Both plans in one line. */
export function supporterPrices(d = new Date()): string {
  return `${supporterPrice("monthly", d)}${clickOfferActive(d) ? "," : ""} or ${supporterPrice("yearly", d)}`;
}

/** The same, saying that the lower first price is the Christmas offer. */
export function supporterPricesNoted(d = new Date()): string {
  return `${supporterPrices(d)}${clickOfferActive(d) ? ` (Christmas offer, ${XMAS_OFFER.pct}% off until 1 January)` : ""}`;
}

/** $49, $24.50 or $1,274: whole dollars stay whole. */
export function usd(n: number): string {
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export function perClick(pack: ClickPack): number {
  return Math.round((packPriceUsd(pack) / pack.clicks) * 100) / 100;
}

/** Percent saved per click vs. the smallest pack, rounded down. */
export function packSavingsPct(pack: ClickPack): number {
  const base = CLICK_PACKS[0].priceUsd / CLICK_PACKS[0].clicks;
  const rate = pack.priceUsd / pack.clicks;
  return Math.max(0, Math.floor((1 - rate / base) * 100));
}

export function newsletterPriceUsd(recipients: number): number {
  return Math.round(Math.max(0, recipients) * NEWSLETTER_PRICE_PER_FOUNDER_USD * 100) / 100;
}

export function findPack(clicks: number | undefined): ClickPack | undefined {
  return CLICK_PACKS.find((p) => p.clicks === clicks);
}

/** One-time fee for each startup after a founder's first listing. */
/** A listing fee is refunded on request when the startup never went live in this time. */
export const LISTING_REFUND_DAYS = 30;
export const ADDITIONAL_LISTING_PRICE_USD = 9.99;

export type ListingKind = "first" | "additional" | "prepaid" | "resubmit";

export function listingKind(o: { existingCount: number; hasPrepaid: boolean; resubmit: boolean }): ListingKind {
  if (o.resubmit) return "resubmit";
  if (o.existingCount < 1) return "first";
  return o.hasPrepaid ? "prepaid" : "additional";
}

export function listingFeeUsd(plan: CheckoutPlan, kind: ListingKind): number {
  return plan.base !== "supporter" && kind === "additional" ? ADDITIONAL_LISTING_PRICE_USD : 0;
}

/** Total due today. Supporter is one monthly or yearly price with nothing added to it. */
export function planTotalUsd(plan: CheckoutPlan, recipients: number, kind: ListingKind = "first"): number {
  if (plan.base === "supporter") return offerUsd(SUPPORTER_PRICES_USD[plan.term ?? "monthly"]);
  let t = offerUsd(listingFeeUsd(plan, kind));
  if (plan.base === "clicks") { const p = findPack(plan.clicks); t += p ? packPriceUsd(p) : 0; }
  if (plan.newsletter) t += offerUsd(newsletterPriceUsd(recipients));
  return Math.round(t * 100) / 100;
}

export function parsePlan(v: unknown): CheckoutPlan {
  if (!v || typeof v !== "object") return DEFAULT_PLAN;
  const o = v as Record<string, unknown>;
  const base = o.base === "clicks" || o.base === "supporter" ? o.base : "free";
  const clicks = base === "clicks" && findPack(Number(o.clicks)) ? Number(o.clicks) : base === "clicks" ? 500 : undefined;
  if (base === "supporter") return { base, term: supporterPlanTerm(o.term) ?? "monthly" };
  return { base, clicks, newsletter: o.newsletter === true, newsletterDate: parseNewsletterDate(o.newsletterDate) };
}
