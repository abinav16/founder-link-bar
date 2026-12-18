const RECENT_MS = 7 * 24 * 3600_000;

/** The running bar reports in by itself, for applicants too. */
export function barSeenRecently(lastHeartbeatAt: string | null | undefined, now: number): boolean {
  if (!lastHeartbeatAt) return false;
  return now - new Date(lastHeartbeatAt).getTime() < RECENT_MS;
}
