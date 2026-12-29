import { describe, expect, it } from "vitest";
import { barSiteFromSearch, visitPath } from "./bar-visit";
import { nameFromHost, readSite } from "./read-site";

describe("a visit that began on the bar", () => {
  it("reads the site from the pill's link only", () => {
    expect(barSiteFromSearch("?utm_source=startupbar&utm_medium=badge&_sbvia=www.Acme.com")).toBe("acme.com");
    expect(barSiteFromSearch("?utm_source=startupbar&utm_medium=badge")).toBe("");
    expect(barSiteFromSearch("?utm_source=startupbar&utm_medium=bar&_sbvia=acme.com")).toBeNull();
    expect(barSiteFromSearch("")).toBeNull();
  });
  it("ignores anything that isn't a site", () => {
    expect(barSiteFromSearch("?utm_source=startupbar&utm_medium=badge&_sbvia=You%20won%20a%20prize!")).toBe("");
  });
  it("marks Apply, and leaves every other page alone", () => {
    expect(visitPath("/apply", "?url=https%3A%2F%2Fme.com", "acme.com")).toBe("/apply?url=https%3A%2F%2Fme.com&utm_source=startupbar&utm_medium=badge&_sbvia=acme.com");
    expect(visitPath("/apply", "", "")).toBe("/apply?utm_source=startupbar&utm_medium=badge");
    expect(visitPath("/apply", "?a=1", null)).toBe("/apply?a=1");
    expect(visitPath("/pricing", "", "acme.com")).toBe("/pricing");
  });
});

describe("the startup's name", () => {
  it.each([["acme.com", "Acme"], ["my-app.co.uk", "My App"], ["app.tutorpe.in", "Tutorpe"], ["blog.acme.io", "Acme"]])("guesses %s", (host, name) => {
    expect(nameFromHost(host)).toBe(name);
  });
  it("waits for a full address", () => { expect(readSite("acme")).toBeNull(); expect(readSite("@acme.com")?.host).toBe("acme.com"); });
});
