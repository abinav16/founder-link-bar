import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
const { client, responses } = vi.hoisted(() => ({ client: { from: vi.fn(), rpc: vi.fn(), upsert: vi.fn() }, responses: [] as unknown[] }));
vi.mock("../supabase", () => ({ supabaseForUser: () => client }));
import submitTool from "./submit-startup";
import type { ToolContext, ToolHandlerResult } from "@lovable.dev/mcp-js";

// Regular prices: pin the clock outside the Christmas offer.
beforeAll(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(2027, 1, 1)); });
afterAll(() => { vi.useRealTimers(); });

const input = { name: "QuickDocs", website_url: "https://quickdocs.dev", description: "Instant developer documentation", category: "Developer Tools" as const, submit: false, startup_id: undefined, placement: "top" as const };
function fields(result: ToolHandlerResult) {
  const value = result.structuredContent;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected structured tool fields");
  return value;
}
const context = { getUserId: () => "owner", getToken: () => "not-a-real-token", signal: new AbortController().signal } as ToolContext;
beforeEach(() => {
  vi.clearAllMocks(); responses.length = 0;
  client.from.mockImplementation(() => {
    const result = responses.shift();
    const chain: Record<string, unknown> = {};
    for (const method of ["select", "eq", "is", "order", "limit", "upsert", "maybeSingle"]) chain[method] = () => chain;
    chain.upsert = client.upsert.mockReturnValue(chain);
    chain.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
    return chain;
  });
});
describe("startup submission handoff", () => {
  it("keeps additional listings at $9.99 and does not submit or consume payment", async () => {
    responses.push({ data: [] }, { data: [] }, { error: null }, { count: 2 }, { data: [] });
    const result = fields(await submitTool.handler(input, context));
    expect(result.listing_fee_usd).toBe(9.99);
    expect(result.status).toBe("payment_required");
    expect(client.rpc).not.toHaveBeenCalled();
    const url = new URL(String(result.continue_url));
    expect(url.searchParams.get("resume")).toBe("1");
    expect(url.searchParams.get("sid")).toBe(result.startup_id);
  });
  it("reports the same half price it tells people during the Christmas offer", async () => {
    vi.setSystemTime(new Date(2026, 11, 28));
    responses.push({ data: [] }, { data: [] }, { error: null }, { count: 2 }, { data: [] });
    const result = await submitTool.handler(input, context);
    vi.setSystemTime(new Date(2027, 1, 1));
    expect(fields(result).listing_fee_usd).toBe(5);
    expect(JSON.stringify(result.content)).toContain("requires $5.");
  });
  it("prepares the first listing free without submitting it", async () => {
    responses.push({ data: [] }, { data: [] }, { error: null }, { count: 0 }, { data: [] });
    const result = fields(await submitTool.handler(input, context));
    expect(client.upsert).toHaveBeenCalledWith(expect.objectContaining({ user_id: "owner", startup_id: result.startup_id }), { onConflict: "user_id,startup_id" });
    expect(result.listing_fee_usd).toBe(0);
    expect(result.status).toBe("installation_required");
    expect(client.rpc).not.toHaveBeenCalled();
  });
  it("does not consume another payment for an already listed startup", async () => {
    responses.push({ data: [{ id: "existing", name: "QuickDocs", status: "pending" }] });
    const result = fields(await submitTool.handler(input, context));
    expect(result.already_submitted).toBe(true);
    expect(client.from).toHaveBeenCalledTimes(1);
    expect(client.rpc).not.toHaveBeenCalled();
  });
});