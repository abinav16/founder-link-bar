import { describe, expect, it } from "vitest";
import { isPaidSupporterCharge } from "./supporter-newsletter";

const paid = { status: "succeeded", currency: "USD", total_amount: 14900, subscription_id: "sub_1" };
describe("Supporter newsletter unlock", () => {
  it("unlocks after the successful $149 yearly charge", () => expect(isPaidSupporterCharge(paid, "sub_1")).toBe(true));
  it("never unlocks on the zero-dollar charge", () => expect(isPaidSupporterCharge({ ...paid, total_amount: 0 }, "sub_1")).toBe(false));
  it("never unlocks on subscription activation alone", () => expect(isPaidSupporterCharge({ ...paid, status: "active" }, "sub_1")).toBe(false));
  it("rejects a failed charge", () => expect(isPaidSupporterCharge({ ...paid, status: "failed" }, "sub_1")).toBe(false));
  it("rejects another subscription", () => expect(isPaidSupporterCharge(paid, "sub_2")).toBe(false));
  it("stays locked on a monthly payment", () => expect(isPaidSupporterCharge({ ...paid, total_amount: 1900 }, "sub_1")).toBe(false));
  it("requires USD", () => expect(isPaidSupporterCharge({ ...paid, currency: "EUR" }, "sub_1")).toBe(false));
  it("unlocks after the half price XMAS26 first year", () => expect(isPaidSupporterCharge({ ...paid, total_amount: 7450 }, "sub_1")).toBe(true));
  it("stays locked below the half price", () => expect(isPaidSupporterCharge({ ...paid, total_amount: 7400 }, "sub_1")).toBe(false));
});
