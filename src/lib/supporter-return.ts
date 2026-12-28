const NOT_PAID = new Set(["failed", "cancelled", "canceled", "on_hold", "expired"]);

/** Reads the address Dodo sends a founder back to after the Supporter checkout. */
export function supporterReturn(params: URLSearchParams): { subscriptionId: string; failed: boolean } {
  return {
    // Dodo adds its own subscription_id after ours, which can still be the unfilled placeholder.
    subscriptionId: params.getAll("subscription_id").find((id) => id && !id.includes("{")) ?? "",
    failed: params.getAll("status").some((s) => NOT_PAID.has(s.toLowerCase())),
  };
}
