const FRESH_SIGNIN_MS = 60_000;
const FRESH_CONFIRM_MS = 15 * 60_000;

// Recognizes newly created OAuth/auto-confirmed accounts (within 60s) and newly
// confirmed email accounts signed in within 15 minutes of creation.
export function isFreshRegistration(
  user: { created_at: string; last_sign_in_at?: string; email_confirmed_at?: string },
  now = Date.now(),
): boolean {
  const created = Date.parse(user.created_at);
  const signedIn = Date.parse(user.last_sign_in_at ?? "");
  if (!Number.isFinite(created) || !Number.isFinite(signedIn) || created > now || signedIn < created) return false;
  if (now - created <= FRESH_SIGNIN_MS && signedIn - created <= FRESH_SIGNIN_MS) return true;
  const confirmed = Date.parse(user.email_confirmed_at ?? "");
  return Number.isFinite(confirmed)
    && now - created <= FRESH_CONFIRM_MS
    && confirmed >= created && confirmed <= now
    && now - confirmed <= FRESH_SIGNIN_MS
    && signedIn >= confirmed && signedIn - confirmed <= FRESH_SIGNIN_MS;
}

export function isNewEmailRegistration(user: { identities?: unknown[] } | null): boolean {
  // Existing-account signUp responses may be deliberately obfuscated.
  return Boolean(user?.identities?.length);
}