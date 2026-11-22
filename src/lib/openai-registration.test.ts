import { describe, expect, it } from "vitest";
import { isFreshRegistration, isNewEmailRegistration } from "./openai-registration";

describe("new-account conversion eligibility", () => {
  const now = Date.parse("2026-11-22T19:40:30Z");
  it("recognizes a newly created OAuth account", () => {
    expect(isFreshRegistration({ created_at: "2026-11-22T19:40:00Z", last_sign_in_at: "2026-11-22T19:40:01Z" }, now)).toBe(true);
  });
  it("recognizes a newly confirmed email account within 15 minutes of signup", () => {
    expect(isFreshRegistration({
      created_at: "2026-11-22T19:35:00Z",
      email_confirmed_at: "2026-11-22T19:40:10Z",
      last_sign_in_at: "2026-11-22T19:40:12Z",
    }, now)).toBe(true);
  });
  it("does not count email confirmations after 15 minutes or returning logins after confirmation", () => {
    expect(isFreshRegistration({
      created_at: "2026-11-22T19:20:00Z",
      email_confirmed_at: "2026-11-22T19:40:10Z",
      last_sign_in_at: "2026-11-22T19:40:12Z",
    }, now)).toBe(false);
    expect(isFreshRegistration({
      created_at: "2026-11-22T19:35:00Z",
      email_confirmed_at: "2026-11-22T19:36:00Z",
      last_sign_in_at: "2026-11-22T19:40:12Z",
    }, now)).toBe(false);
  });
  it("does not count returning logins", () => {
    expect(isFreshRegistration({ created_at: "2026-11-01T00:00:00Z", last_sign_in_at: "2026-11-22T19:40:01Z" }, now)).toBe(false);
  });
  it("does not count session restoration or malformed dates", () => {
    expect(isFreshRegistration({ created_at: "2026-11-22T19:40:00Z" }, now)).toBe(false);
    expect(isFreshRegistration({ created_at: "bad", last_sign_in_at: "bad" }, now)).toBe(false);
  });
  it("does not count obfuscated duplicate email signup responses", () => {
    expect(isNewEmailRegistration({ identities: [] })).toBe(false);
    expect(isNewEmailRegistration(null)).toBe(false);
    expect(isNewEmailRegistration({ identities: [{}] })).toBe(true);
  });
});