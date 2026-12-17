import { afterEach, describe, expect, it, vi } from "vitest";
import { createDodoPayment } from "./dodo-payment.server";

const ok = () => new Response(JSON.stringify({ payment_link: "https://pay.example/x" }), { status: 200 });
const refused = () => new Response(JSON.stringify({ message: "invalid discount" }), { status: 422 });
const sent = (f: ReturnType<typeof vi.fn>, i: number) => JSON.parse(f.mock.calls[i][1].body);

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const at = (d: Date) => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(d); };

describe("createDodoPayment", () => {
  it("applies XMAS26 during the offer", async () => {
    at(new Date(2026, 11, 20));
    const f = vi.fn().mockResolvedValue(ok());
    vi.stubGlobal("fetch", f);
    await createDodoPayment("key", { product_cart: [] }, { offer: true });
    expect(f).toHaveBeenCalledTimes(1);
    expect(sent(f, 0).discount_codes).toEqual(["XMAS26"]);
  });
  it("retries at full price when Dodo refuses the code", async () => {
    at(new Date(2026, 11, 20));
    const f = vi.fn().mockResolvedValueOnce(refused()).mockResolvedValueOnce(ok());
    vi.stubGlobal("fetch", f);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const res = await createDodoPayment("key", { product_cart: [] }, { offer: true });
    expect(res.ok).toBe(true);
    expect(f).toHaveBeenCalledTimes(2);
    expect(sent(f, 1).discount_codes).toBeUndefined();
  });
  it("sends no code when not asked or outside the offer", async () => {
    const f = vi.fn().mockImplementation(async () => ok());
    vi.stubGlobal("fetch", f);
    at(new Date(2026, 11, 20));
    await createDodoPayment("key", { product_cart: [] }, { offer: false });
    at(new Date(2027, 1, 1));
    await createDodoPayment("key", { product_cart: [] }, { offer: true });
    expect(f).toHaveBeenCalledTimes(2);
    expect(sent(f, 0).discount_codes).toBeUndefined();
    expect(sent(f, 1).discount_codes).toBeUndefined();
  });
});
