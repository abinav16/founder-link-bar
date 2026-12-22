import { describe, expect, it } from "vitest";
import { outsideTamilNadu, placeLabel, visitorPlace } from "./visitor-place";

const at = (country: string | null, region: string | null = null, city: string | null = null) => ({ country, region, city });

describe("visitor place", () => {
  it("reads Cloudflare's details from the request or its headers", () => {
    const request = Object.assign(new Request("https://startupbar.co/admin"), { cf: { country: "IN", region: "Tamil Nadu", city: "Chennai" } });
    expect(visitorPlace(request)).toEqual(at("IN", "Tamil Nadu", "Chennai"));
    expect(visitorPlace(new Request("https://startupbar.co/admin", { headers: { "cf-ipcountry": "sg" } }))).toEqual(at("SG"));
    expect(visitorPlace(new Request("https://startupbar.co/admin"))).toEqual(at(null));
  });
  it("writes the place in words", () => {
    expect(placeLabel(at("IN", "Tamil Nadu", "Chennai"))).toBe("Chennai, Tamil Nadu, India");
    expect(placeLabel(at("SG", "Singapore", "Singapore"))).toBe("Singapore");
    expect(placeLabel(at(null))).toBe("Unknown place");
  });
  it("marks only places known to be outside Tamil Nadu", () => {
    expect(outsideTamilNadu(at("IN", "Tamil Nadu"))).toBe(false);
    expect(outsideTamilNadu(at("IN", "Kerala"))).toBe(true);
    expect(outsideTamilNadu(at("US"))).toBe(true);
    expect(outsideTamilNadu(at("IN"))).toBe(false);
    expect(outsideTamilNadu(at(null))).toBe(false);
  });
});
