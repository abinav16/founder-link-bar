import { describe, expect, it } from "vitest";

// Loaded at run time: its type import only resolves inside the edge function.
const path = "../../supabase/functions/send-weekly-digest/founder.ts";
const { reachableFounder } = (await import(/* @vite-ignore */ path)) as { reachableFounder: (admin: never, id: string) => Promise<{ email: string; firstName: string } | null> };

const client = (rows: Record<string, unknown>, fails?: string) => ({
  auth: { admin: { getUserById: async () => ({ data: { user: { email: "Sara@example.com", email_confirmed_at: "2026-01-01", user_metadata: { full_name: "Sara Test" } } }, error: null }) } },
  from: (table: string) => { const q = { select: () => q, eq: () => q, maybeSingle: async () => fails === table ? { data: null, error: new Error("down") } : { data: rows[table] ?? null, error: null } }; return q; },
}) as never;

describe("notes about the bar", () => {
  it("go to founders who never changed anything", async () => expect(await reachableFounder(client({}), "u")).toEqual({ email: "sara@example.com", firstName: "Sara" }));
  it("respect the switch", async () => {
    expect(await reachableFounder(client({ email_preferences: { bar_alerts: false } }), "u")).toBe(null);
    expect(await reachableFounder(client({ email_preferences: { bar_alerts: true } }), "u")).not.toBe(null);
  });
  it("stay unsent when the choice cannot be read", async () => expect(await reachableFounder(client({}, "email_preferences"), "u")).toBe(null));
});
