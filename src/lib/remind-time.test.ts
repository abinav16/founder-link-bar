import { describe, expect, it } from "vitest";
import { MAX_REMINDER_HOURS, applyReminderEmail, cancelReminders, reminderHours } from "../../supabase/functions/send-email/apply-reminder";
import { MAX_OFFER_USD, offerPrice, priceOfferEmail } from "../../supabase/functions/send-email/price-offer";
import { SUPPORTER_PRICES_USD } from "./supporter";
import { DEFAULT_REMIND_HOURS, REMIND_HOURS, remindLabel, remindWhen } from "./remind-time";

describe("the reminder picker", () => {
  it("scrolls hours, then switches to days", () => {
    expect(REMIND_HOURS.map(remindLabel).slice(0, 2)).toEqual(["1 hour", "2 hours"]);
    expect(REMIND_HOURS.map(remindLabel).slice(21, 25)).toEqual(["22 hours", "23 hours", "1 day", "2 days"]);
    expect(remindLabel(REMIND_HOURS.at(-1)!)).toBe("7 days");
    expect(REMIND_HOURS).toContain(DEFAULT_REMIND_HOURS);
  });
  it("only offers times the email sender accepts", () => {
    expect(REMIND_HOURS.map(reminderHours)).toEqual(REMIND_HOURS);
    for (const bad of [0, -1, 1.5, MAX_REMINDER_HOURS + 1, NaN, "3", null, undefined]) expect(reminderHours(bad)).toBeNull();
  });
  it("says the day in plain words", () => {
    const now = new Date(2026, 11, 24, 10, 15);
    expect(remindWhen(3, now)).toBe("today at 1:15 pm");
    expect(remindWhen(20, now)).toBe("tomorrow at 6:15 am");
    expect(remindWhen(72, now)).toBe("Sunday at 10:15 am");
    expect(remindWhen(168, now)).toBe("Thursday, December 31 at 10:15 am");
  });
});

describe("naming a price", () => {
  it("takes whole dollars up to the full price", () => {
    expect(MAX_OFFER_USD).toBe(SUPPORTER_PRICES_USD.yearly);
    expect([1, 60, 149].map(offerPrice)).toEqual([1, 60, 149]);
    for (const bad of [0, -5, 150, 9.5, NaN, "200", null]) expect(offerPrice(bad)).toBeNull();
  });
  it("tells the owner who, what and how much, safely", () => {
    const mail = priceOfferEmail({ name: "A<b>", site: "https://a.example", email: "sam@example.test", price: 200 });
    expect(mail.subject).toBe("A<b> would pay $200 a year for Supporter");
    for (const part of ["A&lt;b&gt;", "https://a.example", "sam@example.test", "$200"]) expect(mail.html).toContain(part);
    expect(mail.html).not.toContain("<b>");
  });
});

describe("the reminder email", () => {
  const mail = applyReminderEmail({ name: "A<b>", desc: "Notes <i>that</i> act", resumeUrl: "https://startupbar.co/apply?resume=1&step=1" });
  it("has no dashes and escapes the name", () => {
    expect(mail.html).toContain("A&lt;b&gt;");
    expect(mail.html).toContain("Notes &lt;i&gt;that&lt;/i&gt; act");
    const body = mail.html.slice(mail.html.indexOf("<h1"), mail.html.indexOf("Founders helping"));
    expect(body.replace(/<[^>]+>/g, " ")).not.toMatch(/[-–—]/);
    expect(mail.subject).not.toMatch(/[-–—]/);
  });
  it("calls off only reminders that are still waiting", async () => {
    const updated: string[] = [];
    const rows = [
      { id: "waiting", message_id: "m1", metadata: { send_at: "2026-12-25T00:00:00Z" } },
      { id: "gone", message_id: "m2", metadata: { send_at: "2026-12-23T00:00:00Z" } },
    ];
    const read = { eq: () => read, then: (f: (v: unknown) => unknown) => Promise.resolve({ data: rows }).then(f) };
    const admin = { from: () => ({ select: () => read, update: () => ({ eq: (_: string, id: string) => { updated.push(id); return Promise.resolve({}); } }) }) };
    const calls: string[] = [];
    const real = globalThis.fetch;
    globalThis.fetch = (async (u: string) => { calls.push(u); return new Response("{}"); }) as typeof fetch;
    try { await cancelReminders(admin, "k", "sam@example.test", Date.parse("2026-12-24T00:00:00Z")); } finally { globalThis.fetch = real; }
    expect(calls).toEqual(["https://api.resend.com/emails/m1/cancel"]);
    expect(updated).toEqual(["waiting"]);
  });
});
