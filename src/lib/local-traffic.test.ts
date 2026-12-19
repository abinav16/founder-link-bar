import { describe, expect, it } from "vitest";
import { isLocalAddress, isLocalTraffic } from "./local-traffic";

describe("local traffic", () => {
  it.each([
    "localhost", "localhost:5173", "http://localhost:5173/", "https://app.localhost/x", "127.0.0.1",
    "http://127.0.0.1:3000/a?b=1", "192.168.1.20", "http://10.0.0.4:8080", "172.20.1.1", "0.0.0.0:4321",
    "http://[::1]:5173/", "macbook.local",
  ])("treats %s as local", (value) => expect(isLocalAddress(value)).toBe(true));

  it.each([
    null, undefined, "", "startupbar.co", "https://startupbar.co/", "localhost.com", "mylocalhost.io",
    "https://example.com/?next=http://localhost:5173", "172.32.0.1", "11.0.0.1", "10.example.com",
    "local.dev", "startupbar", "startupbar:example.com", "android-app://com.google.android.gm/", "not a url",
  ])("treats %s as real", (value) => expect(isLocalAddress(value)).toBe(false));

  it("checks what the browser reports and every page passed in", () => {
    const url = "https://startupbar.co/api/public/widget/pick";
    const live = new Request(url, { headers: { referer: "https://startupbar.co/widget/bar" } });
    expect(isLocalTraffic(live, "example.com", null)).toBe(false);
    expect(isLocalTraffic(live, "localhost", null)).toBe(true);
    expect(isLocalTraffic(live, "example.com", "http://localhost:5173/")).toBe(true);
    expect(isLocalTraffic(new Request(url, { headers: { referer: "http://localhost:5195/" } }))).toBe(true);
  });

  it("keeps counting when the live server sees an internal address", () => {
    expect(isLocalTraffic(new Request("http://localhost:8787/api/public/widget/pick"), "example.com")).toBe(false);
  });
});
