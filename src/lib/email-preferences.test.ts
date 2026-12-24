import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const DEFAULTS: Record<string, Row> = { email_preferences: { weekly_stats: true, bar_alerts: true, news: false } };
let db: Record<string, Row[]>;
let broken: string | null;

/** Just enough of the database client for these rules. */
function from(table: string) {
  const filters: [string, unknown][] = [];
  let act: () => unknown = () => null;
  const hits = () => db[table]!.filter((r) => filters.every(([k, v]) => r[k] === v));
  const run = () => broken === table ? { data: null, error: new Error("down") } : { data: act(), error: null };
  const q = {
    select: () => q,
    eq: (k: string, v: unknown) => { filters.push([k, v]); return q; },
    maybeSingle: async () => { act = () => hits()[0] ?? null; return run(); },
    update: (patch: Row) => { act = () => { hits().forEach((r) => Object.assign(r, patch)); }; return q; },
    delete: () => { act = () => { const gone = hits(); db[table] = db[table]!.filter((r) => !gone.includes(r)); }; return q; },
    upsert: (row: Row, o?: { ignoreDuplicates?: boolean }) => {
      act = () => {
        const old = db[table]!.find((r) => r.email === row.email);
        if (!old) db[table]!.push({ ...DEFAULTS[table], ...row });
        else if (!o?.ignoreDuplicates) Object.assign(old, row);
      };
      return q;
    },
    then: (ok: (v: unknown) => unknown) => Promise.resolve(run()).then(ok),
  };
  return q;
}
const admin = { from } as never;
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: (t: string) => from(t) } }));

import { shouldAskNews } from "./email-preferences";
import { newsLine } from "../../supabase/functions/send-weekly-digest/template";
import { loadEmailPreferences, setEmailTopic, stopAllEmails } from "./email-preferences.server";
import { unsubscribeGet, unsubscribePost } from "./unsubscribe-request";

const me = "sara@example.com";
const pref = () => db.email_preferences!.find((r) => r.email === me);

beforeEach(() => {
  broken = null;
  db = { email_preferences: [], suppressed_emails: [], email_unsubscribe_tokens: [{ token: "tok", email: me }] };
});

describe("email choices", () => {
  it("starts with news off", async () => {
    expect(await loadEmailPreferences(admin, " Sara@Example.com ")).toEqual({ email: me, status: "active", choices: { weekly_stats: true, bar_alerts: true, news: false }, newsAnswered: false });
  });
  it("records when and where someone said yes to news", async () => {
    expect((await setEmailTopic(admin, me, "news", true, "apply")).choices).toMatchObject({ weekly_stats: true, bar_alerts: true, news: true });
    expect(pref()).toMatchObject({ news_opted_in_source: "apply", news_opted_in_at: expect.any(String) });
  });
  it("does not record news consent for other switches", async () => {
    await setEmailTopic(admin, me, "weekly_stats", false, "account");
    expect(pref()).toMatchObject({ weekly_stats: false, news: false });
    expect(pref()).not.toHaveProperty("news_opted_in_at");
  });
  it("asks about news until they answer, then never again", async () => {
    expect(shouldAskNews(await loadEmailPreferences(admin, me))).toBe(true);
    await setEmailTopic(admin, me, "weekly_stats", false, "account");
    expect(shouldAskNews(await loadEmailPreferences(admin, me))).toBe(true);
    expect(shouldAskNews(await setEmailTopic(admin, me, "news", false, "account"))).toBe(false);
    expect(pref()).toMatchObject({ news: false, news_opted_out_at: expect.any(String) });
    expect(shouldAskNews(await setEmailTopic(admin, me, "news", true, "account"))).toBe(false);
  });
  it("never asks someone who unsubscribed", async () => {
    await stopAllEmails(admin, me, {});
    expect(shouldAskNews(await loadEmailPreferences(admin, me))).toBe(false);
  });
  it("stops everything and forgets the news opt in", async () => {
    await setEmailTopic(admin, me, "news", true, "account");
    expect(await stopAllEmails(admin, me, {})).toMatchObject({ status: "stopped", choices: { weekly_stats: false, bar_alerts: false, news: false } });
    expect(pref()).toMatchObject({ news: false, news_opted_out_at: expect.any(String) });
  });
  it("brings back only the one they turn on after stopping", async () => {
    await stopAllEmails(admin, me, {});
    expect(await setEmailTopic(admin, me, "bar_alerts", true, "account")).toMatchObject({ status: "active", choices: { weekly_stats: false, bar_alerts: true, news: false } });
    expect(db.suppressed_emails).toHaveLength(0);
  });
  it("never lifts a bounced address", async () => {
    db.suppressed_emails!.push({ email: me, reason: "bounce" });
    expect((await setEmailTopic(admin, me, "news", true, "account")).status).toBe("undeliverable");
    expect(db.suppressed_emails).toHaveLength(1);
    expect(pref()).toBeUndefined();
  });
});

describe("the offers line in the weekly email", () => {
  const url = "https://startupbar.co/u/tok";
  it("shows only to people who never answered", () => {
    expect(newsLine(null, url)).toContain(`${url}?news=1`);
    expect(newsLine({ news: false, news_opted_out_at: null }, url)).toContain("Yes, send me offers");
    expect(newsLine({ news: true, news_opted_out_at: null }, url)).toBe("");
    expect(newsLine({ news: false, news_opted_out_at: "2026-12-24" }, url)).toBe("");
  });
  it("uses no dashes", () => {
    expect(newsLine(null, url).replace(/<[^>]+>/g, " ")).not.toMatch(/[-–—]/);
  });
});

describe("the link in every email", () => {
  const post = (body: BodyInit, headers = {}, query = "") => unsubscribePost(new Request(`https://startupbar.co/u/tok${query}`, { method: "POST", body, headers }), "tok", {});
  it("unsubscribes when Gmail or Apple Mail press the button", async () => {
    const res = await post("List-Unsubscribe=One-Click", { "content-type": "application/x-www-form-urlencoded" });
    expect(res.status).toBe(200);
    expect(db.suppressed_emails).toMatchObject([{ email: me, reason: "unsubscribe" }]);
  });
  it("only looks, never changes, when the link is opened", async () => {
    expect(await (await unsubscribeGet("tok", {})).json()).toMatchObject({ email: me, status: "active" });
    expect(db.suppressed_emails).toHaveLength(0);
  });
  it("changes one switch", async () => {
    const res = await post(JSON.stringify({ action: "set", topic: "weekly_stats", on: false }));
    expect(await res.json()).toMatchObject({ choices: { weekly_stats: false, bar_alerts: true, news: false } });
  });
  it("keeps the reason they gave", async () => {
    await post("{}");
    await post(JSON.stringify({ action: "reason", reason: "too_many_emails" }));
    expect(db.suppressed_emails).toMatchObject([{ metadata: { reason_code: "too_many_emails" } }]);
    await post(JSON.stringify({ action: "reason", reason: "other", details: " I closed my startup " }));
    expect(db.suppressed_emails).toMatchObject([{ metadata: { reason_code: "other", details: "I closed my startup" } }]);
  });
  it("lets a page from before this version resubscribe", async () => {
    await post("{}");
    expect(await (await post("{}", {}, "?action=resubscribe")).json()).toMatchObject({ unsubscribed: false, choices: { weekly_stats: true, news: false } });
  });
  it("rejects unknown links and choices", async () => {
    expect((await unsubscribePost(new Request("https://a.co", { method: "POST" }), "nope", {})).status).toBe(404);
    expect((await post(JSON.stringify({ action: "set", topic: "other", on: true }))).status).toBe(400);
  });
  it("says so when it could not save", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    broken = "suppressed_emails";
    expect((await post("{}")).status).toBe(500);
  });
});
