/** A paid or trial Supporter right now. No end date means it is still running. */
export function isSupporterNow(s: { membership_mode?: string | null; supporter_until?: string | null }, now = Date.now()) {
  return s.membership_mode === "supporter" && (!s.supporter_until || new Date(s.supporter_until).getTime() > now);
}
