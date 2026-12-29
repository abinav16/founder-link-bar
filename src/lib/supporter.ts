export { SUPPORTER_PRICES_USD, SUPPORTER_SPOTS, supporterPlanTerm, type SupporterPlanTerm } from "../../supabase/functions/create-dodo-checkout/supporter-plan";
import { SUPPORTER_PRICES_USD } from "../../supabase/functions/create-dodo-checkout/supporter-plan";

/** Percent saved by paying yearly instead of twelve months, rounded down. */
export const YEARLY_SAVING_PCT = Math.floor((1 - SUPPORTER_PRICES_USD.yearly / (SUPPORTER_PRICES_USD.monthly * 12)) * 100);

/** What to expect, from our first Supporter: 844 bar views in 7 days, and our usual 4 clicks per 1,000 views. */
export const SUPPORTER_EXPECT = "Expect about 3,600 views and 13 clicks a month. Not guaranteed.";
