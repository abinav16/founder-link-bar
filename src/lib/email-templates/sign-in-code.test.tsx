import { createElement } from "react";
import { render } from "@react-email/render";
import { describe, expect, it } from "vitest";
import { MagicLinkEmail } from "./magic-link";
import { SignupEmail } from "./signup";

const base = { siteName: "StartupBar", siteUrl: "https://startupbar.co", recipient: "a@example.com", confirmationUrl: "https://startupbar.co/verify" };

// The apply popup asks for this code; new accounts get the signup email, returning ones the login email.
describe.each([["login", MagicLinkEmail], ["signup", SignupEmail]])("%s email", (_n, Template) => {
  it("shows the code and keeps the button", async () => {
    const html = await render(createElement(Template, { ...base, token: "482913" }));
    expect(html).toContain("482913");
    expect(html).toContain(base.confirmationUrl);
  });
  it("leaves the code out when there is none", async () => {
    expect(await render(createElement(Template, base))).not.toContain("Asked for a code");
  });
});
