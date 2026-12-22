import { describe, expect, it } from "vitest";
import { nextSupporterPaymentUsd } from "./supporter-payment";

const half = { type: "percentage", amount: 5000 };

describe("next Supporter payment", () => {
  it("is the full year without a discount", () => {
    expect(nextSupporterPaymentUsd(999, [])).toEqual({ usd: 999, thenFull: false });
    expect(nextSupporterPaymentUsd(999, null)).toEqual({ usd: 999, thenFull: false });
  });
  it("is half while the discount has payments left, then full", () => {
    expect(nextSupporterPaymentUsd(999, [{ ...half, cycles_remaining: 1 }])).toEqual({ usd: 499.5, thenFull: true });
    expect(nextSupporterPaymentUsd(999, [{ ...half, cycles_remaining: null }])).toEqual({ usd: 499.5, thenFull: false });
    expect(nextSupporterPaymentUsd(999, [{ ...half, cycles_remaining: 0 }])).toEqual({ usd: 999, thenFull: false });
  });
  it("gives no amount for a discount it can't read", () => {
    expect(nextSupporterPaymentUsd(999, [{ type: "flat", amount: 100, cycles_remaining: 1 }])).toBeNull();
  });
});
