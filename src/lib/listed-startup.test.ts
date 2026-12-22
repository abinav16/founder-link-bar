import { describe, expect, it } from "vitest";
import { findListedStartup, siteHost } from "./listed-startup";

const list = [
  { name: "Rankium", website_url: "https://www.rankium.io/" },
  { name: "Pinforge", website_url: "https://kindbyte.co.uk/pinforge" },
  { name: "BuildWhatter", website_url: "https://kindbyte.co.uk/buildwhatter/" },
  { name: "Unbannable", website_url: "https://unbannable-app.web.app/index.html" },
];
const find = (link: string) => findListedStartup(link, list)?.name ?? null;

describe("findListedStartup", () => {
  it("matches a listed site with or without www, https, a path or UTM tags", () => {
    expect(find("rankium.io")).toBe("Rankium");
    expect(find("https://RANKIUM.io/pricing?utm_source=x")).toBe("Rankium");
    expect(find("https://unbannable-app.web.app/")).toBe("Unbannable");
  });
  it("tells products on a shared host apart", () => {
    expect(find("https://kindbyte.co.uk/pinforge/start")).toBe("Pinforge");
    expect(find("https://kindbyte.co.uk/buildwhatter")).toBe("BuildWhatter");
    expect(find("https://kindbyte.co.uk")).toBeNull();
    expect(find("https://kindbyte.co.uk/pinforge2")).toBeNull();
  });
  it("ignores lookalikes, other subdomains and unfinished links", () => {
    expect(find("notrankium.io")).toBeNull();
    expect(find("other.web.app")).toBeNull();
    expect(find("rankium")).toBeNull();
    expect(siteHost("https://www.Rankium.io/x")).toBe("rankium.io");
  });
});
