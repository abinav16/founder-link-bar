import { describe, expect, it } from "vitest";
import { supporterReturn } from "./supporter-return";

const read = (query: string) => supporterReturn(new URLSearchParams(query));

describe("coming back from the Supporter checkout", () => {
  it("accepts a paid return", () => {
    expect(read("supporter=1&subscription_id=sub_1&status=active")).toEqual({ subscriptionId: "sub_1", failed: false });
  });
  it("skips an unfilled placeholder", () => {
    expect(read("subscription_id={subscription_id}&subscription_id=sub_1&status=active").subscriptionId).toBe("sub_1");
  });
  it("spots a payment that did not go through", () => {
    for (const s of ["failed", "Cancelled", "on_hold"]) expect(read(`subscription_id=sub_1&status=${s}`).failed).toBe(true);
  });
  it("does not call it failed when Dodo sends no status", () => {
    expect(read("subscription_id=sub_1").failed).toBe(false);
  });
});
