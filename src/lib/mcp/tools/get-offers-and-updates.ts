import { defineTool } from "@lovable.dev/mcp-js";
import { BANNER_WEEKLY_CENTS } from "@/lib/banner-ads";
import { ADDITIONAL_LISTING_PRICE_USD, CLICK_PACKS, NEWSLETTER_PRICE_PER_FOUNDER_USD, XMAS_OFFER, clickOfferActive, offerUsd, perFounderLabel, supporterAfterTrial, usd } from "@/lib/checkout-plans";
import { SUPPORTER_PRICE_USD, SUPPORTER_TRIAL_DAYS } from "@/lib/supporter";
import { supabaseForUser } from "../supabase";

const now = (full: number) => ({ today_usd: offerUsd(full), regular_usd: full });

export default defineTool({
  name: "get_offers_and_updates", title: "Offers and updates",
  description: "Read StartupBar's current offer, today's prices next to the regular ones, and recent product updates. Use it when the user asks about prices, discounts, offers, Supporter or what is new. Do not bring up offers the user did not ask about.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    const running = clickOfferActive();
    const today = new Date();
    const lastDay = `${today.getMonth() === 11 ? today.getFullYear() + 1 : today.getFullYear()}-01-01`;
    const offer = running
      ? { name: "Christmas offer", percent_off: XMAS_OFFER.pct, last_day_utc: lastDay, how: "Applied automatically at checkout. No code to type. On Supporter it covers the first year only." }
      : null;
    const prices = {
      first_listing: { today_usd: 0, regular_usd: 0, note: "Free" },
      additional_listing: { ...now(ADDITIONAL_LISTING_PRICE_USD), note: "Once per extra startup" },
      guaranteed_clicks: CLICK_PACKS.map((p) => ({ clicks: p.clicks, ...now(p.priceUsd) })),
      banner_per_week: now(BANNER_WEEKLY_CENTS / 100),
      newsletter_per_founder: { today: perFounderLabel(), regular: `$${NEWSLETTER_PRICE_PER_FOUNDER_USD}` },
      supporter: { free_trial_days: SUPPORTER_TRIAL_DAYS, after_trial: supporterAfterTrial(SUPPORTER_PRICE_USD), note: "Listed across the network with no bar needed on your site" },
    };
    // Added in admin and read live. Prices still answer if this can't load.
    const { data, error } = await supabaseForUser(ctx).from("product_updates").select("title,detail,url,published_on")
      .order("published_on", { ascending: false }).order("created_at", { ascending: false }).limit(4);
    const updates = (error ? [] : data).map((u) => ({ date: u.published_on, title: u.title, detail: u.detail, url: u.url }));
    const lines = [
      offer ? `${offer.name}: ${offer.percent_off}% off, last day ${offer.last_day_utc} (UTC). ${offer.how}` : "No offer is running right now. These are the regular prices.",
      "First startup: free.",
      `Each extra startup: ${usd(offerUsd(ADDITIONAL_LISTING_PRICE_USD))} once.`,
      `Guaranteed Clicks, one-time: ${CLICK_PACKS.map((p) => `${p.clicks} for ${usd(offerUsd(p.priceUsd))}`).join(", ")}.`,
      `Banner: ${usd(offerUsd(BANNER_WEEKLY_CENTS / 100))} a week.`,
      `Sunday newsletter: ${perFounderLabel()} per founder on the list.`,
      `Supporter: ${SUPPORTER_TRIAL_DAYS} days free, then ${supporterAfterTrial(SUPPORTER_PRICE_USD)}.`,
      "All prices are in USD: https://startupbar.co/pricing",
      "",
      updates.length ? "What's new:" : error ? "Recent updates could not be loaded right now." : "No recent updates.",
      ...updates.map((u) => `${u.date}: ${u.title}. ${u.detail}${u.url ? ` ${u.url}` : ""}`),
    ];
    return { content: [{ type: "text", text: lines.join("\n") }], structuredContent: { currency: "USD", offer, prices, updates, pricing_url: "https://startupbar.co/pricing" } };
  },
});
