import { clickOfferActive, XMAS_OFFER } from "./checkout-plans";

/**
 * Creates a Dodo payment link. During the Christmas offer the XMAS26 code
 * (50% off everything except StartupBid) is applied for the buyer. If Dodo refuses
 * the code (say it was never created), the link is made without it, so
 * checkout keeps working and the buyer sees Dodo's real total before paying.
 */
export async function createDodoPayment(apiKey: string, body: Record<string, unknown>, o: { offer: boolean; signal?: AbortSignal }) {
  const send = (b: Record<string, unknown>) =>
    fetch("https://live.dodopayments.com/payments", {
      method: "POST",
      signal: o.signal,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(b),
    });
  if (o.offer && clickOfferActive()) {
    const res = await send({ ...body, discount_codes: [XMAS_OFFER.code] });
    if (res.ok) return res;
    console.warn(`[checkout] Dodo refused discount ${XMAS_OFFER.code} (${res.status}); retrying at full price`);
  }
  return send(body);
}
