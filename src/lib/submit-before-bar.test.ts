import { describe, expect, it } from "vitest";
import { barSeenRecently } from "./bar-seen";
import { readInstallCheck } from "./install-check";
import { agentPrompt, developerMessage, installSnippet } from "./install-snippet";
import { readyEmail, submittedEmail } from "../../supabase/functions/send-email/bar-emails";
import { reminderEmail } from "../../supabase/functions/send-weekly-digest/reminder-email";
import { reminderDue } from "../../supabase/functions/send-weekly-digest/reminder-schedule";

const id = "ba821324-1867-4d95-abe2-8df138a22304";
const now = Date.parse("2026-12-18T12:00:00Z");
const daysAgo = (n: number) => new Date(now - n * 86400000).toISOString();
/** What a reader sees: no tags, no code block. */
const words = (html: string) => html.replace(/<(head|pre)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ");
const unescape = (html: string) => html.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

describe("install check", () => {
  it("explains each problem and passes a working bar", () => {
    expect(readInstallCheck({ installed: true }).status).toBe("live");
    expect(readInstallCheck({ installed: true, cspImgBlocked: true }).status).toBe("csp-img");
    expect(readInstallCheck({ installed: true, cspFrameBlocked: true, cspBlocked: true }).status).toBe("csp-frame");
    expect(readInstallCheck({ installed: true, cspBlocked: true }).status).toBe("csp");
    expect(readInstallCheck({ installed: true, idMismatch: true }).status).toBe("wrong-id");
    expect(readInstallCheck({ installed: false, commentedOut: true }).status).toBe("commented");
    expect(readInstallCheck({ installed: false, error: "Site returned 403" }).status).toBe("error");
    expect(readInstallCheck({ installed: false }).status).toBe("not-found");
  });
  it("only treats the hidden Supporter code as a problem for free listings", () => {
    expect(readInstallCheck({ installed: true, trackMode: true }).status).toBe("track");
    expect(readInstallCheck({ installed: true, trackMode: true }, true).status).toBe("live");
  });
  it("trusts a bar that reported in during the last week", () => {
    expect(barSeenRecently(daysAgo(6), now)).toBe(true);
    expect(barSeenRecently(daysAgo(8), now)).toBe(false);
    expect(barSeenRecently(null, now)).toBe(false);
  });
});

describe("code to install", () => {
  it("is the same everywhere", () => {
    const code = installSnippet(id);
    expect(agentPrompt({ startupId: id, placement: "top" })).toContain(code);
    expect(developerMessage({ startupId: id, url: "https://acme.com/", placement: "top" })).toContain(code);
    expect(unescape(submittedEmail({ firstName: "Sara", name: "BillEasy", startupId: id, barFound: false }).bodyHtml)).toContain(code);
    expect(unescape(reminderEmail({ choicesUrl: "https://startupbar.co/u/tok", firstName: "Sara", startupId: id, name: "BillEasy", switchedOff: false, last: false }).html)).toContain(code);
  });
});

describe("emails", () => {
  const waiting = submittedEmail({ firstName: "Sara", name: "BillEasy", startupId: id, barFound: false });
  const found = submittedEmail({ firstName: "Sara", name: "BillEasy", startupId: id, barFound: true });
  it("leads back to the right startup only while the bar is missing", () => {
    expect(waiting.bodyHtml).toContain(`/dashboard?startup=${id}`);
    expect(found.bodyHtml).not.toContain("<pre");
  });
  it("uses no dashes or hyphens in anything the founder reads", () => {
    const all = [waiting, found].flatMap((m) => [m.subject, m.heading, words(m.bodyHtml)]);
    for (const last of [false, true]) for (const switchedOff of [false, true]) {
      const m = reminderEmail({ choicesUrl: "https://startupbar.co/u/tok", firstName: "Sara", startupId: id, name: "BillEasy", switchedOff, last });
      all.push(m.subject, words(m.html));
    }
    for (const text of all) expect(text).not.toMatch(/[-\u2010-\u2015]/);
  });
  it("escapes what applicants typed", () => {
    const evil = "<img src=x>";
    expect(submittedEmail({ firstName: evil, name: evil, startupId: id, barFound: false }).bodyHtml).not.toContain(evil);
    expect(readyEmail({ name: "x", websiteUrl: 'javascript:alert(1)"><b>' }).bodyHtml).not.toMatch(/href="javascript|"><b>/);
  });
});

describe("reminders", () => {
  it("writes after two days, again after six, then stops", () => {
    expect(reminderDue(daysAgo(1), [], now)).toBeNull();
    expect(reminderDue(daysAgo(2), [], now)).toBe(1);
    expect(reminderDue(daysAgo(5), [daysAgo(3)], now)).toBeNull();
    expect(reminderDue(daysAgo(6), [daysAgo(4)], now)).toBe(2);
    expect(reminderDue(daysAgo(9), [daysAgo(1)], now)).toBeNull();
    expect(reminderDue(daysAgo(10), [daysAgo(8), daysAgo(4)], now)).toBeNull();
    expect(reminderDue(daysAgo(15), [], now)).toBeNull();
  });
});
