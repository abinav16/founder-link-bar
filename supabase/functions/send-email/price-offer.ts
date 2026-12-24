import { shell } from "./template.ts";

/** A yearly price in whole US dollars. The full price is the most anyone would name. */
export const MAX_OFFER_USD = 999;
export function offerPrice(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_OFFER_USD ? value : null;
}

const escapeHtml = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));

/** Goes to the owner only. Replying to it writes straight to the founder. */
export function priceOfferEmail(o: { name: string; site: string; email: string; price: number }) {
  return {
    subject: `${o.name} would pay $${o.price} a year for Supporter`,
    html: shell({
      heading: `${o.name} named a price: $${o.price} a year.`,
      bodyHtml: `
        <p style="margin:0 0 16px;font-size:15px;line-height:1.7;">They want to list <strong>${escapeHtml(o.name)}</strong> without the bar, and closed sign in on Apply.</p>
        <p style="margin:0 0 16px;font-size:15px;line-height:1.9;"><strong>Website:</strong> ${escapeHtml(o.site)}<br><strong>Email:</strong> ${escapeHtml(o.email)}</p>
        <p style="margin:0;font-size:15px;line-height:1.7;">Reply to this email to answer them. They were told a person will write back.</p>`,
      signoff: "Sent from Apply",
    }),
  };
}
