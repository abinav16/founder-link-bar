import { describe, expect, it } from "vitest";
import { isUserClick } from "./bot-filter";

const req = (headers: Record<string, string>) => new Request("https://startupbar.co/api/public/widget/click?id=x", { headers });
const clicked = { "sec-fetch-user": "?1", "sec-fetch-mode": "navigate", "sec-fetch-dest": "document" };

describe("isUserClick", () => {
  it("counts a link a person clicked, in any tab or from the bar's frame", () => {
    expect(isUserClick(req(clicked))).toBe(true);
  });

  it("ignores navigations nobody clicked", () => {
    expect(isUserClick(req({ "sec-fetch-mode": "navigate", "sec-fetch-dest": "document" }))).toBe(false);
  });

  it("ignores background requests and plain programs", () => {
    expect(isUserClick(req({ "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" }))).toBe(false);
    expect(isUserClick(req({ "user-agent": "Mozilla/5.0 Chrome/131.0" }))).toBe(false);
    expect(isUserClick(req({}))).toBe(false);
  });

  it("ignores prefetching, even when it claims a click", () => {
    expect(isUserClick(req({ ...clicked, "sec-purpose": "prefetch" }))).toBe(false);
    expect(isUserClick(req({ ...clicked, purpose: "prefetch" }))).toBe(false);
    expect(isUserClick(req({ ...clicked, "sec-purpose": "prefetch;prerender" }))).toBe(false);
  });
});
