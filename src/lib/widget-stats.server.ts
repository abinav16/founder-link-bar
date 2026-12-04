export type WidgetStats = {
  users: number;
  startups: number;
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

export async function readWidgetStats(
  countUsers: () => Promise<number | null>,
  countStartups: () => Promise<number | null>,
): Promise<WidgetStats> {
  const [users, startups] = await Promise.all([countUsers(), countStartups()]);

  if (
    users === null ||
    startups === null ||
    !Number.isSafeInteger(users) ||
    !Number.isSafeInteger(startups) ||
    users < 0 ||
    startups < 0
  ) {
    throw new Error("Widget stats counts are unavailable");
  }

  return { users, startups };
}
