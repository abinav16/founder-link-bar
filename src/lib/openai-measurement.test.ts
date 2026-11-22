import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const privacy = vi.hoisted(() => ({ allowed: true, change: undefined as (() => void) | undefined, choice: null as "denied" | null }));
vi.mock("./consent", () => ({
  canTrack: async () => privacy.allowed,
  readChoice: () => privacy.choice,
  onConsentChange: (listener: () => void) => { privacy.change = listener; return () => {}; },
  saveChoices: () => { privacy.allowed = false; privacy.choice = "denied"; privacy.change?.(); },
}));

const server = vi.hoisted(() => ({ report: vi.fn(async (_: unknown) => ({ sent: true })) }));
vi.mock("./openai-conversion.functions", () => ({ reportOpenAIRegistration: server.report }));

describe("OpenAI pixel wiring", () => {
  let calls: ReturnType<typeof vi.fn>;
  let append: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    vi.resetModules();
    privacy.allowed = true; privacy.choice = null; privacy.change = undefined;
    calls = vi.fn();
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) });
    vi.stubGlobal("window", { oaiq: calls, location: { pathname: "/auth" }, setTimeout, clearTimeout });
    append = vi.fn(script => { queueMicrotask(() => script.onload()); });
    vi.stubGlobal("document", { createElement: () => ({ dataset: {}, remove: vi.fn() }), head: { appendChild: append } });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ automatic_advanced_matching_enabled: false }) }));
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });
  it("sends registration_completed once through the server with only an opaque event ID", async () => {
    const measurement = await import("./openai-measurement");
    expect(await measurement.measureOpenAIRegistration("test-account")).toBe(true);
    expect(await measurement.measureOpenAIRegistration("test-account")).toBe(false);
    expect(server.report).toHaveBeenCalledTimes(1);
    expect(server.report.mock.calls[0]?.[0]).toEqual({ data: { eventId: expect.stringMatching(/^reg_[a-f0-9]{64}$/), sourceUrl: undefined } });
    expect(append).not.toHaveBeenCalled();
  });
  it("does not load or send when privacy blocks measurement, and never replays that signup", async () => {
    privacy.allowed = false;
    const measurement = await import("./openai-measurement");
    expect(await measurement.measureOpenAIRegistration("blocked-account")).toBe(false);
    privacy.allowed = true;
    expect(await measurement.measureOpenAIRegistration("blocked-account")).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
    expect(append).not.toHaveBeenCalled();
  });
  it("refuses to load a pixel with automatic customer matching enabled", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ automatic_advanced_matching_enabled: true }) }));
    expect(await (await import("./openai-measurement")).measureOpenAIRegistration("matching-account")).toBe(false);
    expect(append).not.toHaveBeenCalled();
    expect(calls).not.toHaveBeenCalled();
  });
  it("sends the provider withdrawal command immediately", async () => {
    const measurement = await import("./openai-measurement");
    const stop = measurement.startOpenAIMeasurement();
    measurement.refuseOpenAIMeasurement();
    expect(calls).toHaveBeenCalledWith("consent", false);
    expect(await measurement.measureOpenAIRegistration("refused-account")).toBe(false);
    stop();
  });
});