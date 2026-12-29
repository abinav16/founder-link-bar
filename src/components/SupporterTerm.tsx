import { useQuery } from "@tanstack/react-query";
import { offerUsd, usd } from "@/lib/checkout-plans";
import { SUPPORTER_PRICES_USD, SUPPORTER_SPOTS, YEARLY_SAVING_PCT, type SupporterPlanTerm } from "@/lib/supporter";
import { getSupporterSpots } from "@/lib/supporter-spots.functions";

/** Monthly or yearly, as two buttons side by side. */
export function SupporterTermPicker({ value, onChange }: { value: SupporterPlanTerm; onChange: (term: SupporterPlanTerm) => void }) {
  return (
    <div className="st-pick" role="radiogroup" aria-label="How often you pay">
      {(["monthly", "yearly"] as const).map((term) => (
        <button key={term} type="button" role="radio" aria-checked={value === term} onClick={(e) => { e.stopPropagation(); onChange(term); }} onKeyDown={(e) => e.stopPropagation()}>
          <span>{term === "monthly" ? "Monthly" : "Yearly"}{term === "yearly" && <em>Save {YEARLY_SAVING_PCT}%</em>}</span>
          <strong>{usd(offerUsd(SUPPORTER_PRICES_USD[term]))}</strong>
        </button>
      ))}
    </div>
  );
}

/** How many Supporter spots are open; null while loading or when unknown. */
export function useSupporterSpots(): number | null {
  const { data } = useQuery({ queryKey: ["supporter-spots"], queryFn: () => getSupporterSpots(), staleTime: 60_000, retry: 1 });
  return data ?? null;
}

export function spotsLabel(left: number | null): string {
  if (left === null) return `Only ${SUPPORTER_SPOTS} spots`;
  return left === 0 ? `All ${SUPPORTER_SPOTS} spots are taken` : `${left} of ${SUPPORTER_SPOTS} spots open`;
}

/** The checkout's own words for why it could not start, or a general line. */
export async function checkoutProblem(error: unknown): Promise<string> {
  const body = await (error as { context?: Response } | null)?.context?.json().catch(() => null);
  return typeof body?.message === "string" ? body.message : "Could not start checkout. Please try again.";
}
