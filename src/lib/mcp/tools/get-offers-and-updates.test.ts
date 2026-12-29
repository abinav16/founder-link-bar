import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ToolContext } from "@lovable.dev/mcp-js";
import { MCP_DOC_TOOLS } from "@/lib/mcp-documentation";
const { reply } = vi.hoisted(() => ({ reply: { data: null as unknown, error: null as unknown } }));
vi.mock("../supabase", () => ({ supabaseForUser: () => { const q: Record<string, unknown> = {}; for (const m of ["from", "select", "order"]) q[m] = () => q; q.limit = async () => reply; return q; } }));
import tool from "./get-offers-and-updates";

const read = async (at: Date) => {
  vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(at);
  const result = await tool.handler({}, {} as ToolContext);
  return { text: (result.content?.[0] as { text: string }).text, data: result.structuredContent as Record<string, any> };
};
const news = { title: "New thing", detail: "It helps.", url: null, published_on: "2026-12-26" };
beforeEach(() => { reply.data = [news]; reply.error = null; });
afterEach(() => { vi.useRealTimers(); });

describe("offers and updates", () => {
  it("quotes the half prices while the offer runs, through its last day", async () => {
    for (const day of [new Date(2026, 11, 28), new Date(2027, 0, 1, 12)]) {
      const { text, data } = await read(day);
      expect(data.offer).toMatchObject({ percent_off: 50, last_day_utc: "2027-01-01" });
      expect(data.prices.guaranteed_clicks[0]).toEqual({ clicks: 100, today_usd: 24.5, regular_usd: 49 });
      expect(text).toContain("100 for $24.50");
      expect(text).toContain("$74.50 for your first year, then $149/year");
      expect(data.prices.supporter).toMatchObject({ first_month: { today_usd: 9.5, regular_usd: 19 }, first_year: { today_usd: 74.5, regular_usd: 149 }, yearly_renewal_usd: 149, spots_in_total: 5 });
    }
  });
  it("goes back to regular prices by itself", async () => {
    const { text, data } = await read(new Date(2027, 0, 2));
    expect(data.offer).toBeNull();
    expect(text).toContain("No offer is running");
    expect(text).toContain("100 for $49");
    expect(text).not.toMatch(/Christmas|50%|24\.50/);
  });
  it("shares what was added in admin", async () => {
    const { text, data } = await read(new Date(2027, 0, 2));
    expect(text).toContain("2026-12-26: New thing. It helps.");
    expect(data.updates).toEqual([{ date: "2026-12-26", title: "New thing", detail: "It helps.", url: null }]);
  });
  it("still answers prices when updates can't load", async () => {
    reply.data = null; reply.error = { message: "down" };
    const { text, data } = await read(new Date(2027, 0, 2));
    expect(text).toContain("100 for $49");
    expect(text).toContain("could not be loaded");
    expect(data.updates).toEqual([]);
  });
  it("is in the public guide", () => {
    expect(MCP_DOC_TOOLS.some((t) => t.name === tool.name)).toBe(true);
  });
});
