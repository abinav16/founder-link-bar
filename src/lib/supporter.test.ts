import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { SUPPORTER_PRICES_USD, SUPPORTER_SPOTS, YEARLY_SAVING_PCT } from "./supporter";
import { subscriptionTerm, supporterPlanTerm } from "../../supabase/functions/create-dodo-checkout/supporter-plan";
import { supporterTerm, supporterUnpaid } from "../../supabase/functions/create-dodo-checkout/supporter-term";

describe("Supporter billing", () => {
  it("costs 19 USD a month or 149 a year, with 5 spots", () => {
    assert.deepEqual(SUPPORTER_PRICES_USD, { monthly: 19, yearly: 149 });
    assert.equal(YEARLY_SAVING_PCT, 34);
    assert.equal(SUPPORTER_SPOTS, 5);
  });
  it("only accepts the two plans, so an old page can't pick a price", () => {
    assert.equal(supporterPlanTerm("yearly"), "yearly");
    for (const bad of [undefined, null, "", "annual", 1]) assert.equal(supporterPlanTerm(bad), null);
  });
  it("reads the plan of a running subscription", () => {
    assert.equal(subscriptionTerm({ metadata: { term: "monthly" }, payment_frequency_interval: "Year" }), "monthly");
    assert.equal(subscriptionTerm({ payment_frequency_interval: "Year" }), "yearly");
    assert.equal(subscriptionTerm({ metadata: {} }), null);
  });
  it("follows Dodo's billing date", () => {
    const now = Date.parse("2026-12-29T12:00:00Z");
    assert.equal(supporterTerm({ status: "active", next_billing_date: "2027-12-29T12:00:00Z" }, now)?.until, "2027-12-29T12:00:00.000Z");
  });
  it("treats a declined yearly charge as unpaid", () => {
    assert.equal(supporterUnpaid("on_hold"), true);
    assert.equal(supporterUnpaid("failed"), true);
    assert.equal(supporterUnpaid("active"), false);
    assert.equal(supporterTerm({ status: "on_hold", next_billing_date: "2027-12-29T12:00:00Z" }, Date.parse("2026-12-29")), null);
  });
  it("does not extend the term on repeated confirmation", () => {
    const sub = { status: "active", next_billing_date: "2027-10-24T12:00:00Z" };
    assert.deepEqual(supporterTerm(sub, Date.parse("2026-10-24")), supporterTerm(sub, Date.parse("2026-10-25")));
  });
  it("preserves cancellation through the end of the term", () => {
    assert.equal(supporterTerm({ status: "active", next_billing_date: "2026-10-24T12:00:00Z", cancel_at_next_billing_date: true }, Date.parse("2026-10-17"))?.cancelling, true);
  });
  it("rejects failed or expired periods", () => {
    assert.equal(supporterTerm({ status: "failed", next_billing_date: "2026-10-24" }, Date.parse("2026-10-17")), null);
    assert.equal(supporterTerm({ status: "active", next_billing_date: "2026-10-24" }, Date.parse("2026-10-25")), null);
  });
});