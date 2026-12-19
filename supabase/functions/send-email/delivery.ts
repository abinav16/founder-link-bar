export const FROM = 'StartupBar <hello@startupbar.co>';
export const ADMIN_EMAIL = 'danielabinav16@gmail.com';

/**
 * The owner's hidden copy of a one-off account email, like an approval. Always
 * BCC, so founders never see the address. Never use it for emails with an
 * unsubscribe link (the link in the copy would switch off the founder's emails)
 * or for sign in links and codes.
 */
export function ownerCopy(to: string | string[]): { bcc?: string } {
  const recipients = Array.isArray(to) ? to : [to];
  return recipients.some((email) => email.trim().toLowerCase() === ADMIN_EMAIL)
    ? {}
    : { bcc: ADMIN_EMAIL };
}
