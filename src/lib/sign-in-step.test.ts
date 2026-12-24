import { describe, expect, it } from "vitest";
import { isLeaveReason, signInLeavers, sourceHost, type SignInEvent } from "./sign-in-step";

const at = (n: number, url: string | null, moment: string | null, more: object = {}, type = "apply_step"): SignInEvent =>
  ({ event_type: type, startup_name: "Sample", website_url: url, created_at: `2026-12-24T00:0${n}:00Z`, metadata: { ...(moment ? { moment } : {}), ...more } });

describe("who left at the sign in popup", () => {
  it("joins tries for the same site and keeps the answer", () => {
    const [row, ...rest] = signInLeavers([
      at(1, "https://a.example/", "auth_opened", { country: "AE", source: "x.com" }), at(2, "https://a.example/", "auth_closed"),
      at(3, "https://www.a.example", "auth_opened"), at(4, "https://www.a.example", "auth_closed"), at(5, "https://a.example", "auth_reason", { reason: "unsure" }),
      at(6, "https://a.example", "auth_reminder"),
      at(7, "https://a.example", "auth_offer"),
    ]);
    expect(rest).toEqual([]);
    expect(row).toMatchObject({ site: "a.example", tries: 2, stoppedAt: "closed", reason: "unsure", reminder: true, offer: true, country: "AE", source: "x.com" });
  });
  it("leaves out anyone who signed in or submitted", () => {
    expect(signInLeavers([at(1, "https://a.example", "auth_opened"), at(2, "https://a.example", "auth_done")])).toEqual([]);
    expect(signInLeavers([at(1, "https://a.example", "auth_opened"), at(2, "https://a.example", null, {}, "submitted")])).toEqual([]);
  });
  it("says where they stopped", () => {
    expect(signInLeavers([at(1, "https://a.example", "auth_opened"), at(2, "https://a.example", "auth_google")])[0].stoppedAt).toBe("google");
    expect(signInLeavers([at(1, "https://a.example", "auth_opened"), at(2, "https://a.example", "auth_email_sent"), at(3, "https://a.example", "auth_closed")])[0].stoppedAt).toBe("code");
  });
  it("only accepts our own answers", () => {
    expect(isLeaveReason("later")).toBe(true);
    expect(isLeaveReason("toString")).toBe(false);
  });
  it("keeps only the site name of where they came from", () => {
    expect(sourceHost("https://www.example.com/a?email=b")).toBe("example.com");
    expect(sourceHost("https://startupbar.co/pricing")).toBeNull();
    expect(sourceHost("android-app://com.reddit.frontpage/")).toBe("reddit.com");
    expect(sourceHost("nonsense")).toBeNull();
  });
});
