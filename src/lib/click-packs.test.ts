import { beforeEach, describe, expect, it, vi } from "vitest";
const rpc = vi.fn();
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: (...a: unknown[]) => rpc(...a) } }));
import { countedToday, countPackClick } from "./click-packs.server";

const id = "6a520807-b62b-4145-8c05-b2c862af8e05";
const click = (cookie = "") => new Request("https://startupbar.co/api/public/widget/click?id=x", { headers: cookie ? { cookie } : {} });

describe("click packs", () => {
  beforeEach(() => rpc.mockReset());

  it("counts a click and remembers the browser for a day", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    const cookie = await countPackClick(click(), id);
    expect(rpc).toHaveBeenCalledWith("record_delivered_click", { _startup_id: id });
    expect(cookie).toContain("Max-Age=86400");
    expect(countedToday(click(`other=2; ${cookie!.split(";")[0]}`), id)).toBe(true);
  });

  it("does not count the same browser twice, but still counts another startup", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    expect(await countPackClick(click("sb_pack_6a520807=1"), id)).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
    expect(await countPackClick(click("sb_pack_6a520807=1"), "0f4b14a2-e1f1-49e8-a3c5-b8f1e53c4360")).not.toBeNull();
  });

  it("sets no cookie without an open pack, and never breaks the visit", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValueOnce({ data: false, error: null });
    expect(await countPackClick(click(), id)).toBeNull();
    rpc.mockResolvedValueOnce({ data: null, error: { message: "missing function" } });
    expect(await countPackClick(click(), id)).toBeNull();
    rpc.mockRejectedValueOnce(new Error("offline"));
    expect(await countPackClick(click(), id)).toBeNull();
  });
});
