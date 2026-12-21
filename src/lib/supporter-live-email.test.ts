import { describe, expect, it } from "vitest";
import { isHolidaySeason, supporterLiveEmail } from "../../supabase/functions/send-email/bar-emails";
import { ownerCopy } from "../../supabase/functions/send-email/delivery";

const base = { firstName: "Dimitry", name: "Rankium", startupId: "a41aeaab-aa19-4159-bb8f-08d44802517e", slug: "rankium" };

describe("the Supporter approval email", () => {
  it("never asks for the bar or the code", () => {
    const { bodyHtml } = supporterLiveEmail({ ...base, trialEnds: null });
    expect(bodyHtml).not.toMatch(/<pre|loader\.js|keep the embed/i);
    expect(bodyHtml).toContain("No bar on your site");
    expect(bodyHtml).toContain("completely optional");
  });

  it("mentions the free week and the weekly email only while the trial runs", () => {
    const trial = supporterLiveEmail({ ...base, trialEnds: new Date("2026-12-28T18:37:10Z") }).bodyHtml;
    expect(trial).toContain("Your free week runs until 28 December");
    expect(trial).toContain("Once your free week ends and your first year starts, Rankium is featured in our weekly email to founders that same week.");
    const paid = supporterLiveEmail({ ...base, trialEnds: null }).bodyHtml;
    expect(paid).not.toContain("free week");
    expect(paid).toContain("Rankium is featured in our weekly email to founders this week.");
  });

  it("adds the Christmas card only from 1 December to 6 January", () => {
    expect(isHolidaySeason(new Date("2026-12-01T00:00:00Z"))).toBe(true);
    expect(isHolidaySeason(new Date("2027-01-06T12:00:00Z"))).toBe(true);
    expect(isHolidaySeason(new Date("2027-01-07T00:00:00Z"))).toBe(false);
    expect(isHolidaySeason(new Date("2026-11-30T23:00:00Z"))).toBe(false);
    const xmas = supporterLiveEmail({ ...base, trialEnds: null, now: new Date("2026-12-22T00:00:00Z") }).bodyHtml;
    const feb = supporterLiveEmail({ ...base, trialEnds: null, now: new Date("2027-02-10T00:00:00Z") }).bodyHtml;
    expect(xmas).toContain("Merry Christmas and a happy new year");
    expect(feb).not.toContain("Merry Christmas");
  });

  it("uses still snow only, with no animation", () => {
    const xmas = supporterLiveEmail({ ...base, trialEnds: null, now: new Date("2026-12-22T00:00:00Z") });
    expect(xmas.topHtml).toContain("&#10052;");
    expect(xmas.bodyHtml + xmas.topHtml).not.toMatch(/animation|@keyframes|<style/);
    expect(supporterLiveEmail({ ...base, trialEnds: null, now: new Date("2027-02-10T00:00:00Z") }).topHtml).toBeUndefined();
  });

  it("has no dashes in its words and escapes the startup name", () => {
    const e = supporterLiveEmail({ ...base, name: "A<b>", trialEnds: new Date("2026-12-28T18:37:10Z"), now: new Date("2026-12-22T00:00:00Z") });
    const text = e.bodyHtml.replace(/<[^>]+>/g, " ").replace(/https?:\S+/g, "");
    expect(text).not.toMatch(/[\u2013\u2014]| - /);
    expect(e.bodyHtml).not.toContain("A<b>");
  });

  it("goes to the founder with a hidden copy to the owner", () => {
    expect(ownerCopy("dimitry@rankium.io")).toEqual({ bcc: "danielabinav16@gmail.com" });
  });
});
