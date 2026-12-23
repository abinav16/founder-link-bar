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
  const mail = codeRemovedEmail({ name: "Move <Chat>", websiteUrl: "https://movechat.app" });
  it("asks for feedback and invites a reply", () => {
    expect(mail.body).toContain("what made you remove it?");
    expect(mail.body).toContain("Just reply to this email");
  });
  it("uses no dashes and escapes names", () => {
    const words = `${mail.subject} ${mail.heading} ${mail.reasonLine} ${mail.body.replace(/<[^>]+>/g, " ")}`;
    expect(words).not.toMatch(/[-–—]/);
    expect(mail.body).toContain("Move &lt;Chat&gt;");
  });
});
