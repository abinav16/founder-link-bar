import { describe, expect, it } from "vitest";
import { cityStartups } from "./city-startups";

describe("city membership", () => {
  it("includes both newly approved listings even with no recent impressions", () => {
    const existing = Array.from({ length: 72 }, (_, i) => ({ id: `existing-${i}`, impressions_24h: 1 }));
    const approved = [...existing, { id: "packday", impressions_24h: 0 }, { id: "generativeseo", impressions_24h: 0 }];
    const city = cityStartups(approved);
    expect(city).toHaveLength(74);
    expect(city.map((s) => s.id)).toContain("packday");
    expect(city.map((s) => s.id)).toContain("generativeseo");
  });
});