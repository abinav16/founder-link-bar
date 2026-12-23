import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { codeRemovedEmail } from "../../supabase/functions/send-email/bar-emails";
import { REJECT_REASONS, rejectReasonsFor, suggestedReason } from "./reject-reasons";

const member = { supporter: false, warned: false, everSeen: false };

describe("reject reasons", () => {
  it("has an email for every reason", () => {
    const source = readFileSync("supabase/functions/send-email/index.ts", "utf8");
    for (const r of REJECT_REASONS) expect(source).toMatch(new RegExp(`\\n {8}${r.value}: `));
  });
  it("never offers bar reasons for a Supporter", () => {
    expect(rejectReasonsFor(true).map((r) => r.value)).toEqual(["not_allowed_type", "low_quality", "duplicate", "broken_site", "generic"]);
  });
  it("tells removed code apart from code that was never added", () => {
    expect(suggestedReason({ ...member, badge: "removed", everSeen: true })).toBe("code_removed");
    expect(suggestedReason({ ...member, badge: "missing" })).toBe("widget_not_installed");
    expect(suggestedReason({ ...member, badge: "idle", warned: true, everSeen: true })).toBe("code_removed");
    expect(suggestedReason({ ...member, badge: "idle", warned: true })).toBe("widget_not_installed");
  });
  it("never suggests a bar reason for a Supporter", () => {
    expect(suggestedReason({ badge: "removed", supporter: true, warned: true, everSeen: true })).toBe("not_allowed_type");
  });
});

describe("the code removed email", () => {
  const base = { name: "Move <Chat> & Co", websiteUrl: "https://www.movechat.app/", startupId: "a41aeaab-aa19-4159-bb8f-08d44802517e" };
  const mail = codeRemovedEmail({ ...base, views: 1330, clicks: 16 });
  it("asks why, then about a premium feature, with answers that open a written reply", () => {
    const links = [...mail.body.matchAll(/href="(mailto:[^"]+)"/g)].map((m) => new URL(m[1].replace(/&amp;/g, "&")));
    expect(links).toHaveLength(6);
    expect(mail.body).toContain("Would you rather stay if we offered you a premium feature?");
    for (const l of links) expect(l.pathname).toBe("hello@startupbar.co");
    expect(links[1].searchParams.get("subject")).toBe("Move <Chat> & Co: It did not bring enough visitors");
    expect(links[1].searchParams.get("body")).toContain("It did not bring enough visitors.");
  });
  it("links back to their own saved application", () => {
    expect(mail.body).toContain(`https://startupbar.co/apply?resubmit=${base.startupId}`);
  });
  it("shows their results only when they got clicks", () => {
    expect(mail.body).toContain("1,330");
    expect(codeRemovedEmail({ ...base, views: 1, clicks: 1 }).body.replace(/<[^>]+>/g, "")).toContain("shown 1 time and 1 person clicked");
    expect(codeRemovedEmail({ ...base, views: 90, clicks: 0 }).body).not.toContain("While it was here");
    expect(codeRemovedEmail(base).body).not.toContain("While it was here");
  });
  it("uses no dashes and escapes names", () => {
    const words = `${mail.subject} ${mail.heading} ${mail.reasonLine} ${mail.body.replace(/<[^>]+>/g, " ")}`;
    expect(words).not.toMatch(/[-–—]/);
    expect(mail.body).toContain("Move &lt;Chat&gt; &amp; Co");
    expect(mail.body).not.toContain("<Chat>");
  });
});
