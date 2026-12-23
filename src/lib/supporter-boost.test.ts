import { describe, expect, it } from "vitest";
import { getHostFactors, hostFactors, pickForBar } from "./supporter-boost";

const items = [{ id: "paid" }, { id: "a" }, { id: "b" }, { id: "c" }];
const weights = { paid: 2, a: 4, b: 1, c: 1 };
const supporters = new Set(["paid"]);

function share(id: string, options: Partial<Parameters<typeof pickForBar>[1]> = {}, list = items, runs = 40_000) {
  let hits = 0;
  for (let i = 0; i < runs; i++) if (pickForBar(list, { weights, supporters, ...options }).id === id) hits++;
  return hits / runs;
}

describe("hostFactors", () => {
  const hosts = { good: { views: 3000, clicks: 30 }, dead: { views: 6000, clicks: 3 }, tiny: { views: 4, clicks: 1 }, silent: { views: 0, clicks: 0 } };
  const f = hostFactors(hosts);

  it("favours sites whose visitors click", () => {
    expect(f.good).toBeGreaterThan(1.3);
    expect(f.dead).toBeLessThan(0.6);
  });
  it("does not trust one click on a tiny site", () => expect(f.tiny).toBeLessThan(f.good));
  it("stays inside its limits", () => {
    for (const n of Object.values(f)) { expect(n).toBeGreaterThanOrEqual(0.25); expect(n).toBeLessThanOrEqual(2); }
  });
  it("does nothing without clicks to learn from", () => expect(hostFactors({ a: { views: 100, clicks: 0 } })).toEqual({}));
});

describe("pickForBar", () => {
  it("gives a Supporter the top free member's share", () => {
    expect(share("paid")).toBeCloseTo(4 / 10, 1);
    expect(share("a")).toBeCloseTo(4 / 10, 1);
  });
  it("shows Supporters less on sites nobody clicks on", () => expect(share("paid", { hostFactor: 0.25 })).toBeCloseTo(1 / 7, 1));
  it("gives Supporters about half of our own site, plus their usual share", () => expect(share("paid", { ownSite: true })).toBeCloseTo(0.5 + 0.5 * 0.4, 1));
  it("lets Supporters take turns on our own site", () => {
    const two = { supporters: new Set(["paid", "b"]), ownSite: true };
    expect(Math.abs(share("paid", two) - share("b", two))).toBeLessThan(0.03);
  });
  it("changes nothing when there are no Supporters", () => {
    expect(share("a", { supporters: new Set(), ownSite: true })).toBeCloseTo(4 / 8, 1);
  });
  it("ignores a Supporter who can't be shown on this site", () => {
    expect(share("a", { ownSite: true }, items.slice(1))).toBeCloseTo(4 / 6, 1);
  });
  it("never shows a paused startup", () => expect(share("b", { weights: { ...weights, b: 0 } })).toBe(0));
});

describe("getHostFactors", () => {
  it("adds up the days, then reuses the answer", async () => {
    let calls = 0;
    const day = (startup_id: string, given: number, clicks_given: number) => ({ startup_id, given, clicks_given });
    const client = { rpc: async () => { calls++; return { error: null, data: [day("good", 1000, 9), day("good", 1000, 11), day("dead", 4000, 1)] }; } };
    const f = await getHostFactors(client, ["good", "dead"]);
    expect(f.good).toBeGreaterThan(f.dead);
    expect(await getHostFactors(client, ["good", "dead"])).toEqual(f);
    expect(calls).toBe(1);
  });
});
