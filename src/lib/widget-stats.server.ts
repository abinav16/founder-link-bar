export type WidgetStats = {
  users: number;
  startups: number;
  approved_startups: number;
  pending_startups: number;
  rejected_startups: number;
  active_widgets: number;
  signups_today: number;
};

type WidgetCountReaders = {
  [Key in keyof WidgetStats]: () => Promise<number | null>;
};

export async function hasValidWidgetToken(
  provided: string | null,
  expected: string | undefined,
): Promise<boolean> {
  if (!provided || !expected) return false;

  const encoder = new TextEncoder();
  const [providedDigest, expectedDigest] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const providedBytes = new Uint8Array(providedDigest);
  const expectedBytes = new Uint8Array(expectedDigest);
  let difference = 0;

  for (let index = 0; index < providedBytes.length; index += 1) {
    difference |= (providedBytes[index] ?? 0) ^ (expectedBytes[index] ?? 0);
  }

  return difference === 0;
}

export type AuthUserPage = {
  users: Array<{ created_at?: string | null }>;
  total?: number | null;
};

export type AuthUserPageReader = (
  page: number,
  perPage: number,
) => Promise<AuthUserPage | null>;

const IST_OFFSET_MS = 330 * 60_000; // Asia/Kolkata is UTC+5:30 year-round.
const DAY_MS = 86_400_000;
const MAX_USER_PAGES = 25;

export function istDayWindowUtc(now: Date): { start: Date; end: Date } {
  const dayStartShifted = Math.floor((now.getTime() + IST_OFFSET_MS) / DAY_MS) * DAY_MS;
  const start = new Date(dayStartShifted - IST_OFFSET_MS);
  return { start, end: new Date(start.getTime() + DAY_MS) };
}

export async function countSignupsInWindow(
  readPage: AuthUserPageReader,
  dayWindow: { start: Date; end: Date },
  perPage = 1000,
): Promise<number | null> {
  const startMs = dayWindow.start.getTime();
  const endMs = dayWindow.end.getTime();
  let count = 0;

  for (let page = 1; page <= MAX_USER_PAGES; page += 1) {
    const result = await readPage(page, perPage);
    if (!result) return null;

    for (const user of result.users) {
      const created =
        typeof user.created_at === "string" ? Date.parse(user.created_at) : Number.NaN;
      if (Number.isFinite(created) && created >= startMs && created < endMs) count += 1;
    }

    if (result.users.length < perPage) return count;
    if (typeof result.total === "number" && page * perPage >= result.total) return count;
  }

  return null;
}

function requireCount(value: number | null): number {
  if (value === null || !Number.isSafeInteger(value) || value < 0) {
    throw new Error("Widget stats counts are unavailable");
  }
  return value;
}

export async function readWidgetStats(
  readers: WidgetCountReaders,
): Promise<WidgetStats> {
  const [users, startups, approvedStartups, pendingStartups, rejectedStartups, activeWidgets, signupsToday] =
    await Promise.all([
      readers.users(),
      readers.startups(),
      readers.approved_startups(),
      readers.pending_startups(),
      readers.rejected_startups(),
      readers.active_widgets(),
      readers.signups_today(),
    ]);

  return {
    users: requireCount(users),
    startups: requireCount(startups),
    approved_startups: requireCount(approvedStartups),
    pending_startups: requireCount(pendingStartups),
    rejected_startups: requireCount(rejectedStartups),
    active_widgets: requireCount(activeWidgets),
    signups_today: requireCount(signupsToday),
  };
}
