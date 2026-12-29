import type { WantedProduct } from "./dodo-product.ts";
import { SUPPORTER_PRICES_USD, type SupporterPlanTerm } from "./supporter-plan.ts";

/** A Supporter plan exactly as we sell it in Dodo. */
export function supporterProduct(term: SupporterPlanTerm): WantedProduct {
  const usd = SUPPORTER_PRICES_USD[term];
  return {
    name: `StartupBar Supporter (${term})`,
    description: "Your startup is shown across the StartupBar network, with no bar on your own site.",
    tag: `supporter_${term}_${usd}`,
    price: {
      type: "recurring_price",
      currency: "USD",
      price: usd * 100,
      purchasing_power_parity: false,
      tax_inclusive: true,
      payment_frequency_count: 1,
      payment_frequency_interval: term === "monthly" ? "Month" : "Year",
      // How long it can keep renewing before it ends by itself.
      subscription_period_count: 20,
      subscription_period_interval: "Year",
      trial_period_days: 0,
    },
  };
}
