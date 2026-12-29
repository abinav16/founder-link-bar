const API = "https://live.dodopayments.com/products";

export interface WantedProduct {
  name: string;
  description: string;
  /** Marks the product as ours. It carries the price, so a new price gets a new product and old buyers keep theirs. */
  tag: string;
  price: {
    type: "recurring_price" | "one_time_price";
    currency: "USD";
    price: number;
    purchasing_power_parity: false;
    tax_inclusive: boolean;
    pay_what_you_want?: false;
    payment_frequency_count?: number;
    payment_frequency_interval?: "Month" | "Year";
    subscription_period_count?: number;
    subscription_period_interval?: "Year";
    trial_period_days?: number;
  };
}

interface DodoProduct {
  product_id: string;
  created_at: string;
  brand_id?: string;
  tax_category?: string;
  metadata?: Record<string, string> | null;
  price_detail?: { type?: string; price?: number; currency?: string; pay_what_you_want?: boolean; payment_frequency_interval?: string; payment_frequency_count?: number } | null;
}

/**
 * The Dodo id of a product we sell. The first checkout creates it and every
 * later one finds it again. `oldId` is the product it replaces, whose brand and
 * tax category are kept. Returns null rather than risk charging a wrong price.
 */
export async function dodoProductId(want: WantedProduct, apiKey: string, oldId?: string, send: typeof fetch = fetch): Promise<string | null> {
  const headers = { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" };
  const all: DodoProduct[] = [];
  for (let page = 0; page < 10; page++) {
    const res = await send(`${API}?page_size=100&page_number=${page}`, { headers });
    // Without the full list we can't tell if it exists, and creating blindly would pile up copies.
    if (!res.ok) { console.error("[dodo] product list failed", res.status); return null; }
    const items = ((await res.json()) as { items?: DodoProduct[] }).items ?? [];
    all.push(...items);
    if (items.length < 100) break;
  }
  const tagged = all.filter((p) => p.metadata?.startupbar_plan === want.tag).sort((a, b) => a.created_at.localeCompare(b.created_at));
  if (tagged.length) {
    // Someone may have edited it in Dodo, so check what it really charges.
    const right = tagged.find(({ price_detail: d }) => d?.type === want.price.type && d.price === want.price.price && d.currency === "USD" && !d.pay_what_you_want
      && (want.price.type === "one_time_price" || (d.payment_frequency_interval === want.price.payment_frequency_interval && d.payment_frequency_count === 1)));
    if (!right) console.error("[dodo] the product no longer matches our price", want.tag);
    return right?.product_id ?? null;
  }
  const old = all.find((p) => p.product_id === oldId);
  const body = {
    name: want.name, description: want.description, price: want.price, metadata: { startupbar_plan: want.tag },
    tax_category: old?.tax_category ?? "saas", ...(old?.brand_id ? { brand_id: old.brand_id } : {}),
  };
  const res = await send(API, { method: "POST", headers, body: JSON.stringify(body) });
  if (!res.ok) { console.error("[dodo] product create failed", res.status, (await res.text()).slice(0, 300)); return null; }
  return ((await res.json()) as { product_id?: string }).product_id ?? null;
}
