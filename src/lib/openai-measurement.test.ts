import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OPENAI_PIXEL_ID, registrationEventId, sendOpenAIRegistration } from "./openai-conversion.server";

const privacy = vi.hoisted(() => ({ allowed: true, change: undefined as (() => void) | undefined, choice: null as "denied" | null }));
vi.mock("./consent", () => ({
  canTrack: async () => privacy.allowed,
  readChoice: () => privacy.choice,
  onConsentChange: (listener: () => void) => { privacy.change = listener; return () => {}; },
  saveChoices: () => { privacy.allowed = false; privacy.choice = "denied"; privacy.change?.(); },
}));

const server = vi.hoisted(() => ({ report: vi.fn(async (_: unknown) => ({ sent: true })) }));
vi.mock("./openai-conversion.functions", () => ({ reportOpenAIRegistration: server.report }));

describe("OpenAI server-side conversion wiring", () => {
  let append: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    vi.resetModules();
    privacy.allowed = true; privacy.choice = null; privacy.change = undefined;
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) });
    vi.stubGlobal("window", { location: { pathname: "/auth", href: "https://startupbar.co/auth" } });
    append = vi.fn();
    vi.stubGlobal("document", { createElement: () => ({ dataset: {}, remove: vi.fn() }), head: { appendChild: append } });
    vi.stubGlobal("fetch", vi.fn());
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });
  it("sends registration_completed once through the server with only an opaque event ID", async () => {
    const measurement = await import("./openai-measurement");
    expect(await measurement.measureOpenAIRegistration("test-account")).toBe(true);
    expect(await measurement.measureOpenAIRegistration("test-account")).toBe(false);
    expect(server.report).toHaveBeenCalledTimes(1);
    expect(server.report.mock.calls[0]?.[0]).toEqual({
      data: { eventId: expect.stringMatching(/^reg_[a-f0-9]{64}$/), sourceUrl: "https://startupbar.co/auth" },
    });
    expect(fetch).not.toHaveBeenCalled();
    expect(append).not.toHaveBeenCalled();
  });
  it("does not load or send when privacy blocks measurement, and never replays that signup", async () => {
    privacy.allowed = false;
    const measurement = await import("./openai-measurement");
    expect(await measurement.measureOpenAIRegistration("blocked-account")).toBe(false);
    privacy.allowed = true;
    expect(await measurement.measureOpenAIRegistration("blocked-account")).toBe(false);
    expect(server.report).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    expect(append).not.toHaveBeenCalled();
  });
  it("never loads a browser script or sends from embedded widget routes", async () => {
    vi.stubGlobal("window", { location: { pathname: "/widget", href: "https://startupbar.co/widget" } });
    const measurement = await import("./openai-measurement");
    const stop = measurement.startOpenAIMeasurement();
    expect(await measurement.measureOpenAIRegistration("widget-account")).toBe(false);
    expect(server.report).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    expect(append).not.toHaveBeenCalled();
    stop();
  });
  it("stops future server reports immediately on opt-out", async () => {
    const measurement = await import("./openai-measurement");
    const stop = measurement.startOpenAIMeasurement();
    measurement.refuseOpenAIMeasurement();
    expect(await measurement.measureOpenAIRegistration("refused-account")).toBe(false);
    expect(server.report).not.toHaveBeenCalled();
    stop();
  });
});

describe("OpenAI Conversions API server sender", () => {
  const now = Date.parse("2026-11-22T20:00:00Z");
  it("posts registration_completed with opaque ID and no customer data for fresh accounts", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, text: async () => "{\"accepted_events\":1}" }) as unknown as typeof fetch;
    const eventId = await registrationEventId("user-123");
    const result = await sendOpenAIRegistration({
      apiKey: "test-key",
      userId: "user-123",
      createdAt: "2026-11-22T19:55:00Z",
      eventId,
      sourceUrl: "https://startupbar.co/auth",
      now,
      fetchImpl,
    });
    expect(result).toEqual({ sent: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`https://bzr.openai.com/v1/events?pid=${OPENAI_PIXEL_ID}`);
    const payload = JSON.parse(String(init.body));
    expect(payload).toEqual({
      validate_only: false,
      events: [{
        id: eventId,
        type: "registration_completed",
        timestamp_ms: now,
        source_url: "https://startupbar.co/auth",
        action_source: "web",
        data: { type: "customer_action" },
      }],
    });
  });
  it("rejects accounts older than 15 minutes, mismatched IDs, or missing keys", async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    const eventId = await registrationEventId("user-123");
    expect(await sendOpenAIRegistration({
      apiKey: "test-key", userId: "user-123", createdAt: "2026-11-22T19:40:00Z", eventId,
      sourceUrl: "https://startupbar.co/auth", now, fetchImpl,
    })).toEqual({ sent: false });
    expect(await sendOpenAIRegistration({
      apiKey: "test-key", userId: "user-123", createdAt: "2026-11-22T19:59:00Z", eventId: `reg_${"0".repeat(64)}`,
      sourceUrl: "https://startupbar.co/auth", now, fetchImpl,
    })).toEqual({ sent: false });
    expect(await sendOpenAIRegistration({
      apiKey: undefined, userId: "user-123", createdAt: "2026-11-22T19:59:00Z", eventId,
      sourceUrl: "https://startupbar.co/auth", now, fetchImpl,
    })).toEqual({ sent: false });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});