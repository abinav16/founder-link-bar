// OAuth does not expose an is_new_user flag. This conservative window only
// recognizes an account created during its current successful sign-in.
export function isFreshRegistration(user: { created_at: string; last_sign_in_at?: string }, now = Date.now()): boolean {
  const created = Date.parse(user.created_at);
  const signedIn = Date.parse(user.last_sign_in_at ?? "");
  return Number.isFinite(created) && Number.isFinite(signedIn)
    && created <= now && now - created <= 60_000
    && signedIn >= created && signedIn - created <= 60_000;
}

export function isNewEmailRegistration(user: { identities?: unknown[] } | null): boolean {
  // Existing-account signUp responses may be deliberately obfuscated.
  return Boolean(user?.identities?.length);
}