import { describe, expect, it } from "vitest";
import { isAssistantConnect, oauthReturnPath } from "./oauth-return-path";

describe("OAuth return boundary", () => {
  it("preserves the authorization request and fragment", () => {
    expect(oauthReturnPath("/.lovable/oauth/consent?authorization_id=123#account")).toBe("/.lovable/oauth/consent?authorization_id=123#account");
  });
  it("knows when someone is only connecting an assistant", () => {
    expect(isAssistantConnect("/.lovable/oauth/consent?authorization_id=123")).toBe(true);
    for (const path of ["/dashboard", "/", "/apply?next=/.lovable/oauth/consent"]) expect(isAssistantConnect(path)).toBe(false);
  });
  it("rejects external redirects, network paths, backslashes and control characters", () => {
    for (const value of ["https://outside.invalid", "//outside.invalid", "/\\outside.invalid", "/auth\n", null]) expect(oauthReturnPath(value)).toBe("/");
  });
});