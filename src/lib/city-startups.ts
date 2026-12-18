// The network supplies approved listings; recent traffic must not gate city membership.
export function cityStartups<T extends { id: string }>(approved: T[]): T[] {
  return approved;
}