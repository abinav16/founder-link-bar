export type WidgetStats = {
  users: number;
  startups: number;
  approved_startups: number;
  pending_startups: number;
  rejected_startups: number;
  active_widgets: number;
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

function requireCount(value: number | null): number {
  if (value === null || !Number.isSafeInteger(value) || value < 0) {
    throw new Error("Widget stats counts are unavailable");
  }
  return value;
}

export async function readWidgetStats(
  readers: WidgetCountReaders,
): Promise<WidgetStats> {
  const [users, startups, approvedStartups, pendingStartups, rejectedStartups, activeWidgets] =
    await Promise.all([
      readers.users(),
      readers.startups(),
      readers.approved_startups(),
      readers.pending_startups(),
      readers.rejected_startups(),
      readers.active_widgets(),
    ]);

  return {
    users: requireCount(users),
    startups: requireCount(startups),
    approved_startups: requireCount(approvedStartups),
    pending_startups: requireCount(pendingStartups),
    rejected_startups: requireCount(rejectedStartups),
    active_widgets: requireCount(activeWidgets),
  };
}
