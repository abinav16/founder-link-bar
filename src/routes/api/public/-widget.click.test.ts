import { beforeEach, describe, expect, it, vi } from "vitest";

const id = "6a520807-b62b-4145-8c05-b2c862af8e05";
const adminRpc = vi.fn();
const insert = vi.fn(async () => ({ error: null }));
const startup = { website_url: "https://example.com/", status: "approved", app_store_url: null as string | null, play_store_url: null };
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: (...a: unknown[]) => adminRpc(...a) } }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({
  from: (t: string) => t === "clicks" ? { insert } : { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: startup }) }) }) },
  rpc: async () => ({ data: true }),
}) }));
vi.mock("@/lib/host-check", () => ({ isApprovedHost: async () => true }));
vi.mock("@/lib/local-traffic", () => ({ isLocalTraffic: () => false }));
import { Route } from "./widget.click";

const person = { "user-agent": "Mozilla/5.0 (Macintosh) Version/18.0 Safari/605.1.15", "sec-fetch-user": "?1", "sec-fetch-site": "cross-site" };
const visit = (query = "", headers: Record<string, string> = person) =>
  (Route.options as any).server.handlers.GET({ request: new Request(`https://startupbar.co/api/public/widget/click?id=${id}${query}`, { headers }) }) as Promise<Response>;

describe("widget click with a click pack", () => {
  beforeEach(() => { adminRpc.mockReset().mockResolvedValue({ data: true, error: null }); insert.mockClear(); startup.app_store_url = null; });

  it("counts a real click, sets the cookie and still opens the startup", async () => {
    const res = await visit();
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("https://example.com/");
    expect(res.headers.get("set-cookie")).toContain("sb_pack_6a520807=1");
    expect(insert).toHaveBeenCalledTimes(1);
  });
  it("counts a click that opens an app store too", async () => {
    startup.app_store_url = "https://apps.apple.com/app/id123";
    const res = await visit("&store=apple");
    expect(res.headers.get("location")).toContain("apps.apple.com");
    expect(res.headers.get("set-cookie")).toContain("sb_pack_");
  });
  it("ignores bots, previews and a second click that day", async () => {
    await visit("", { "user-agent": "Googlebot" });
    await visit("&source=preview");
    const again = await visit("", { ...person, cookie: "sb_pack_6a520807=1" });
    expect(adminRpc).not.toHaveBeenCalled();
    expect(again.headers.get("set-cookie")).toBeNull();
    expect(again.status).toBe(302);
  });
});
