import { describe, expect, it } from "vitest";
import { cleanQuote } from "./BarPreviewCard";

describe("hover card quote", () => {
  it("keeps every word the founder wrote", () => {
    const quote = "Hi! I'm an indie developer who got frustrated by the subscription-only trend. So I built a free space to support \"buy once\" software.";
    expect(cleanQuote(quote)).toBe(quote);
  });
  it("removes typed quote marks and handles missing quotes", () => {
    expect(cleanQuote('"Built for\n friends"')).toBe("Built for friends");
    for (const value of [null, undefined, "", "  "]) expect(cleanQuote(value)).toBe("");
  });
});
