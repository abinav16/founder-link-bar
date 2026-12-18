const DAY = 24 * 3600_000;
export const FIRST_AFTER_DAYS = 2;
export const SECOND_AFTER_DAYS = 6;
export const STOP_AFTER_DAYS = 14;

/** Two gentle notes at most: after two days and after six. Null when nothing is due. */
export function reminderDue(createdAt: string, sentAt: string[], now: number): 1 | 2 | null {
  const age = (now - new Date(createdAt).getTime()) / DAY;
  if (age > STOP_AFTER_DAYS || sentAt.length >= 2) return null;
  if (sentAt.length === 0) return age >= FIRST_AFTER_DAYS ? 1 : null;
  const sinceLast = (now - Math.max(...sentAt.map((t) => new Date(t).getTime()))) / DAY;
  return age >= SECOND_AFTER_DAYS && sinceLast >= 3 ? 2 : null;
}
