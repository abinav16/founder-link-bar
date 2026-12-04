import { describe, expect, it } from "vitest";
import {
  countSignupsInWindow,
  hasValidWidgetToken,
  istDayWindowUtc,
  readWidgetStats,
  type AuthUserPage,
} from "./widget-stats.server";

const readers = {
  users: async () => 436,
  startups: async () => 182,
  approved_startups: async () => 73,
  pending_startups: async () => 0,
  rejected_startups: async () => 109,
  active_widgets: async () => 70,
  signups_today: async () => 3,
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
      signups_today: 3,
    });
  });

  it("does not return partial stats when any count is unavailable", async () => {
    await expect(
      readWidgetStats({ ...readers, approved_startups: async () => null }),
    ).rejects.toThrow("Widget stats counts are unavailable");
  });

  it("does not return partial stats when today's signup count is unavailable", async () => {
    await expect(
      readWidgetStats({ ...readers, signups_today: async () => null }),
    ).rejects.toThrow("Widget stats counts are unavailable");
  });

  it("rejects invalid negative counts", async () => {
    await expect(
      readWidgetStats({ ...readers, active_widgets: async () => -1 }),
    ).rejects.toThrow("Widget stats counts are unavailable");
  });
});

describe("India-time signup window", () => {
  it("starts the day at midnight Asia/Kolkata (UTC+5:30)", () => {
    expect(istDayWindowUtc(new Date("2026-12-04T05:00:00Z"))).toEqual({
      start: new Date("2026-12-03T18:30:00Z"),
      end: new Date("2026-12-04T18:30:00Z"),
    });
    expect(istDayWindowUtc(new Date("2026-12-03T18:29:59Z")).start).toEqual(
      new Date("2026-12-02T18:30:00Z"),
    );
    expect(istDayWindowUtc(new Date("2026-12-03T18:30:00Z")).start).toEqual(
      new Date("2026-12-03T18:30:00Z"),
    );
  });

  it("counts only users created inside the India-day window", async () => {
    const dayWindow = {
      start: new Date("2026-12-03T18:30:00Z"),
      end: new Date("2026-12-04T18:30:00Z"),
    };
    const pages: AuthUserPage[] = [
      {
        users: [
          { created_at: "2026-12-04T05:00:00Z" },
          { created_at: "2026-12-03T18:30:00Z" },
        ],
        total: 5,
      },
      {
        users: [
          { created_at: "2026-12-03T18:29:59Z" },
          { created_at: "2026-12-02T12:00:00Z" },
        ],
        total: 5,
      },
      { users: [{ created_at: null }], total: 5 },
    ];
    const readPage = async (page: number): Promise<AuthUserPage | null> =>
      pages[page - 1] ?? null;

    await expect(countSignupsInWindow(readPage, dayWindow, 2)).resolves.toBe(2);
  });

  it("reports unavailable when a user page fails", async () => {
    const dayWindow = {
      start: new Date("2026-12-03T18:30:00Z"),
      end: new Date("2026-12-04T18:30:00Z"),
    };
    await expect(countSignupsInWindow(async () => null, dayWindow, 2)).resolves.toBeNull();
  });
});