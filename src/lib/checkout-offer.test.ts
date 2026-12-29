import { afterEach, describe, expect, it, vi } from "vitest";
import { buildOrderLines } from "./checkout-order";
import { CLICK_PACKS, clickOfferActive, packPriceUsd, planTotalUsd, usd, XMAS_OFFER, offerCents, offerUsd, perFounderLabel, supporterPrice, supporterPrices, supporterPricesNoted } from "./checkout-plans";

afterEach(() => { vi.useRealTimers(); });
const at = (d: Date) => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(d); };

describe("Christmas click offer", () => {
  it("runs from 1 December through 1 January", () => {
    expect(clickOfferActive(new Date(2026, 10, 30))).toBe(false);
    expect(clickOfferActive(new Date(2026, 11, 1))).toBe(true);
    expect(clickOfferActive(new Date(2027, 0, 1, 23, 59))).toBe(true);
    expect(clickOfferActive(new Date(2027, 0, 2))).toBe(false);
  });
  it("halves every pack, matching the XMAS26 code", () => {
    expect(XMAS_OFFER).toEqual({ code: "XMAS26", pct: 50 });
    const d = new Date(2026, 11, 20);
    expect(CLICK_PACKS.map((p) => packPriceUsd(p, d))).toEqual([24.5, 49.5, 89.5, 149.5]);
    expect(CLICK_PACKS.map((p) => packPriceUsd(p, new Date(2027, 0, 5)))).toEqual([49, 99, 179, 299]);
  });
  it("order totals and plan totals use the offer price", () => {
    at(new Date(2026, 11, 20));
    expect(buildOrderLines({ base: "clicks", clicks: 500 }, { needsListing: false, audience: 0 })?.totalCents).toBe(8950);
    expect(planTotalUsd({ base: "clicks", clicks: 100 }, 0)).toBe(24.5);
    expect(planTotalUsd({ base: "supporter", term: "yearly" }, 0)).toBe(74.5);
  });
  it("formats whole and part dollars", () => {
    expect(usd(49)).toBe("$49");
    expect(usd(24.5)).toBe("$24.50");
    expect(usd(2548)).toBe("$2,548");
  });

  it("halves every other product during the offer, never after", () => {
    const dec = new Date(2026, 11, 20), feb = new Date(2027, 1, 1);
    expect(offerUsd(999, dec)).toBe(499.5);
    expect(offerUsd(49, dec)).toBe(24.5);
    expect(offerUsd(9.99, dec)).toBe(5);
    expect(offerCents(4900 * 3, dec)).toBe(7350);
    expect(offerUsd(999, feb)).toBe(999);
    expect(offerCents(4900, feb)).toBe(4900);
    expect(perFounderLabel(dec)).toBe("$0.125");
    expect(perFounderLabel(feb)).toBe("$0.25");
    expect(supporterPrice("yearly", dec)).toBe("$74.50 for your first year, then $149/year");
    expect(supporterPrice("monthly", dec)).toBe("$9.50 for your first month, then $19/month");
    expect(supporterPrices(feb)).toBe("$19/month or $149/year");
  });
  it("names the Christmas offer only while it runs", () => {
    expect(supporterPricesNoted(new Date(2026, 11, 30))).toBe(`${supporterPrices(new Date(2026, 11, 30))} (Christmas offer, 50% off until 1 January)`);
    expect(supporterPricesNoted(new Date(2027, 0, 2))).toBe("$19/month or $149/year");
  });
});
