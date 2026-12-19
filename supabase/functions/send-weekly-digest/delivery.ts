// Mirrors send-email/delivery.ts; edge functions bundle independently and cannot import each other.
// Nothing sent from here is copied to the owner: every email carries the founder's own unsubscribe link.
export const FROM = 'StartupBar <hello@startupbar.co>';
