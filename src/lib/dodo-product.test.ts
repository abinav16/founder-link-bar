import { describe, expect, it, vi } from "vitest";
import { dodoProductId } from "../../supabase/functions/create-dodo-checkout/dodo-product";
import { supporterProduct } from "../../supabase/functions/create-dodo-checkout/supporter-product";
import { bannerWeekProduct } from "./banner-ads";

/** A small stand-in for Dodo that remembers what was created. */
function dodo(items: Record<string, unknown>[] = [], listOk = true) {
  const created: Record<string, unknown>[] = [];
  const send = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method !== "POST") return new Response(JSON.stringify({ items }), { status: listOk ? 200 : 500 });
    const body = JSON.parse(String(init.body));
    created.push(body);
    items.push({ ...body, product_id: `new_${created.length}`, created_at: "2027-01-02", price_detail: body.price });
    return new Response(JSON.stringify({ product_id: `new_${created.length}` }));
  });
  return { created, send: send as unknown as typeof fetch };
}

describe("our products in Dodo", () => {
  it("creates each one once and reuses it", async () => {
    const { created, send } = dodo([{ product_id: "old", created_at: "2026-01-01", tax_category: "digital_products", brand_id: "b1" }]);
    const id = (want: Parameters<typeof dodoProductId>[0]) => dodoProductId(want, "k", "old", send);
    expect(await id(supporterProduct("monthly"))).toBe("new_1");
    expect(await id(supporterProduct("monthly"))).toBe("new_1");
    expect(await id(supporterProduct("yearly"))).toBe("new_2");
    expect(await id(bannerWeekProduct())).toBe("new_3");
    expect(await id(bannerWeekProduct())).toBe("new_3");
    expect(created.map((c) => (c.price as { price: number }).price)).toEqual([1900, 14900, 2000]);
    expect(created[0]).toMatchObject({ tax_category: "digital_products", brand_id: "b1", price: { payment_frequency_interval: "Month", trial_period_days: 0, tax_inclusive: true } });
    expect(created[1]).toMatchObject({ price: { payment_frequency_interval: "Year" } });
    expect(created[2]).toMatchObject({ price: { type: "one_time_price" } });
  });
  it("creates nothing when Dodo can't list the products", async () => {
    const { created, send } = dodo([], false);
    expect(await dodoProductId(supporterProduct("monthly"), "k", undefined, send)).toBeNull();
    expect(created).toEqual([]);
  });
  it("never charges a price that was changed in Dodo", async () => {
    const p = supporterProduct("monthly");
    const { created, send } = dodo([{ product_id: "x", created_at: "2027-01-02", metadata: { startupbar_plan: p.tag }, price_detail: { ...p.price, price: 9900 } }]);
    expect(await dodoProductId(p, "k", undefined, send)).toBeNull();
    expect(created).toEqual([]);
  });
});
