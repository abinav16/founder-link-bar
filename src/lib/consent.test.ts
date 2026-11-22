import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("advertising privacy gate", () => {
  beforeEach(() => {
    vi.resetModules();
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) });
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("location", { hostname: "startupbar.co" });
    const target = new EventTarget();
    vi.stubGlobal("window", { dispatchEvent: target.dispatchEvent.bind(target), gtag: vi.fn() });
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each(["DE", "GB", "CH", "CA", "XX", "T1"])("skips %s without a banner", async country => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, text: async () => `h=startupbar.co\nloc=${country}\n` }));
    expect(await (await import("./consent")).canTrack("advertising")).toBe(false);
  });
  it("allows ordinary measurement outside consent regions", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, text: async () => "h=startupbar.co\nloc=IN\n" }));
    expect(await (await import("./consent")).canTrack("advertising")).toBe(true);
  });
  it("blocks failed and mismatched region lookups", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, text: async () => "h=another.site\nloc=IN\n" }));
    expect(await (await import("./consent")).canTrack("advertising")).toBe(false);
    vi.resetModules();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await (await import("./consent")).canTrack("advertising")).toBe(false);
  });
  it("respects GPC even over a saved acceptance", async () => {
    localStorage.setItem("cookie_consent_advertising", JSON.stringify({ choice: "granted", at: Date.now() }));
    vi.stubGlobal("navigator", { globalPrivacyControl: true });
    expect(await (await import("./consent")).canTrack("advertising")).toBe(false);
  });
  it("refusal during a pending location check overrides the result", async () => {
    let complete: ((value: unknown) => void) | undefined;
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise(resolve => { complete = resolve; })));
    const consent = await import("./consent");
    const pending = consent.canTrack("advertising");
    consent.saveChoices({ advertising: "denied" });
    complete?.({ ok: true, text: async () => "h=startupbar.co\nloc=IN\n" });
    expect(await pending).toBe(false);
  });
});