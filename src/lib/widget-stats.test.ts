import { describe, expect, it } from "vitest";
import { hasValidWidgetToken, readWidgetStats } from "./widget-stats.server";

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

  it("returns the total auth users and total startup rows", async () => {
    await expect(readWidgetStats(async () => 431, async () => 87)).resolves.toEqual({
      users: 431,
      startups: 87,
    });
  });

  it("does not return partial stats when either count is unavailable", async () => {
    await expect(readWidgetStats(async () => 431, async () => null)).rejects.toThrow(
      "Widget stats counts are unavailable",
    );
  });
});
