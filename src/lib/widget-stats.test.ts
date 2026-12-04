import { describe, expect, it } from "vitest";
import { hasValidWidgetToken, readWidgetStats } from "./widget-stats.server";

const readers = {
  users: async () => 436,
  startups: async () => 182,
  approved_startups: async () => 73,
  pending_startups: async () => 0,
  rejected_startups: async () => 109,
  active_widgets: async () => 70,
};

describe("phone widget stats", () => {
  it("accepts only the exact configured widget token", async () => {
    await expect(hasValidWidgetToken("phone-secret", "phone-secret")).resolves.toBe(true);
    await expect(hasValidWidgetToken("wrong-secret", "phone-secret")).resolves.toBe(false);
    await expect(hasValidWidgetToken(null, "phone-secret")).resolves.toBe(false);
  });

  it("rejects every token when WIDGET_TOKEN is not configured", async () => {
    await expect(hasValidWidgetToken("phone-secret", undefined)).resolves.toBe(false);
    await expect(hasValidWidgetToken("", "")).resolves.toBe(false);
  });

  it("returns total users and every requested startup count", async () => {
    await expect(readWidgetStats(readers)).resolves.toEqual({
      users: 436,
      startups: 182,
      approved_startups: 73,
      pending_startups: 0,
      rejected_startups: 109,
      active_widgets: 70,
    });
  });

  it("does not return partial stats when any count is unavailable", async () => {
    await expect(
      readWidgetStats({ ...readers, approved_startups: async () => null }),
    ).rejects.toThrow("Widget stats counts are unavailable");
  });

  it("rejects invalid negative counts", async () => {
    await expect(
      readWidgetStats({ ...readers, active_widgets: async () => -1 }),
    ).rejects.toThrow("Widget stats counts are unavailable");
  });
});
