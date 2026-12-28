import { createHmac } from "crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// One Supporter row, and a record of every change made to it.
const { db } = vi.hoisted(() => ({ db: { member: null as null | { id: string }, updates: [] as Array<Record<string, unknown>> } }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "gt"]) q[m] = () => q;
      q.maybeSingle = async () => ({ data: db.member });
      q.update = (row: Record<string, unknown>) => { db.updates.push(row); return { eq: async () => ({ error: null }) }; };
      return q;
    },
  },
}));
import { Route } from "../routes/api/public/dodo-webhook";

const KEY = "c2VjcmV0";
const post = (event: unknown) => {
  const body = JSON.stringify(event), ts = String(Math.floor(Date.now() / 1000));
  const sig = createHmac("sha256", Buffer.from(KEY, "base64")).update(`m1.${ts}.${body}`).digest("base64");
  const request = new Request("https://startupbar.co/api/public/dodo-webhook", { method: "POST", body, headers: { "webhook-id": "m1", "webhook-timestamp": ts, "webhook-signature": `v1,${sig}` } });
  return (Route.options as any).server.handlers.POST({ request }) as Promise<Response>;
};
const dodoSays = (status: string, ok = true) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ status }), { status: ok ? 200 : 503 })));

beforeEach(() => { vi.stubEnv("DODO_WEBHOOK_SECRET", KEY); vi.stubEnv("DODO_PAYMENTS_API_KEY", "test"); db.member = { id: "s1" }; db.updates = []; });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("a declined Supporter charge", () => {
  it("ends the benefits now instead of leaving an unpaid year", async () => {
    dodoSays("on_hold");
    for (const type of ["subscription.on_hold", "payment.failed"]) {
      db.updates = [];
      expect((await post({ type, data: { subscription_id: "sub_1", status: "failed" } })).status).toBe(200);
      expect(db.updates).toHaveLength(1);
      expect(Date.parse(db.updates[0].supporter_until as string)).toBeLessThanOrEqual(Date.now());
    }
  });
  it("ignores a late failure once the plan is active again", async () => {
    dodoSays("active");
    await post({ type: "payment.failed", data: { subscription_id: "sub_1", status: "failed" } });
    expect(db.updates).toEqual([]);
  });
  it("asks Dodo to retry when the live status can't be read", async () => {
    dodoSays("", false);
    expect((await post({ type: "subscription.on_hold", data: { subscription_id: "sub_1", status: "on_hold" } })).status).toBe(502);
    expect(db.updates).toEqual([]);
  });
  it("leaves everyone else alone", async () => {
    db.member = null; dodoSays("on_hold");
    expect((await post({ type: "payment.failed", data: { subscription_id: "sub_2", status: "failed" } })).status).toBe(200);
    expect(db.updates).toEqual([]);
  });
});
