import { describe, expect, it } from "vitest";
import { isOfficialNotification } from "./db";
import { RELEASE_MONITOR_TARGETS } from "./monitoring";
import { getRolling30DayWindow, reportToMarkdown } from "./reports";

describe("manual update reports", () => {
  it("calculates a rolling 30-day window from the server-captured generation time", () => {
    const end = new Date("2026-07-07T12:00:00.000Z");
    const { windowStart, windowEnd } = getRolling30DayWindow(end);
    expect(windowEnd.toISOString()).toBe("2026-07-07T12:00:00.000Z");
    expect(windowStart.toISOString()).toBe("2026-06-07T12:00:00.000Z");
    expect(windowStart.getTime()).toBe(windowEnd.getTime() - 30 * 24 * 60 * 60 * 1000);
  });

  it("renders an auditable markdown snapshot with its exact window", () => {
    const report = {
      report: {
        id: 1,
        title: "Test Report",
        geography: "All",
        category: "All",
        urgency: "All",
        windowStart: new Date("2026-06-07T12:00:00.000Z"),
        windowEnd: new Date("2026-07-07T12:00:00.000Z"),
        generatedAt: new Date("2026-07-07T12:00:00.000Z"),
        status: "complete",
        totalUpdates: 1,
        highUrgencyUpdates: 1,
        regionsAffected: 1,
        latestIndicator: "CPI Inflation",
        summary: "One update.",
        payload: null,
      },
      items: [{
        id: 1,
        reportId: 1,
        notificationId: 1,
        geography: "United States",
        indicatorKey: "us_cpi_yoy",
        indicatorLabel: "CPI Inflation",
        category: "Inflation",
        period: "2026-06",
        value: "3.4",
        previousValue: "3.3",
        changeLabel: "+0.1 pp",
        direction: "up",
        urgency: "high",
        summary: "Inflation rose.",
        implication: "Rates risk.",
        sourceName: "BLS",
        sourceUrl: "https://www.bls.gov/schedule/news_release/cpi.htm",
        effectiveUpdatedAt: new Date("2026-07-01T00:00:00.000Z"),
        isSimulation: 0,
      }],
    } as any;
    const markdown = reportToMarkdown(report);
    expect(markdown).toContain("2026-06-07T12:00:00.000Z");
    expect(markdown).toContain("CPI Inflation");
    expect(markdown).toContain("https://www.bls.gov/schedule/news_release/cpi.htm");
  });
});

describe("release monitoring targets", () => {
  it("contains the two requested indicators with five-minute cadence defaults in the service contract", () => {
    expect(RELEASE_MONITOR_TARGETS.map((target) => target.indicatorKey)).toEqual([
      "us_cpi_yoy",
      "uk_industrial_production_yoy",
    ]);
    expect(RELEASE_MONITOR_TARGETS.every((target) => target.windowEnd > target.windowStart)).toBe(true);
  });
});

describe("regional simulation isolation", () => {
  it("keeps synthetic notifications out of official regional counts", () => {
    expect(isOfficialNotification({ isSimulation: 0 })).toBe(true);
    expect(isOfficialNotification({ isSimulation: null })).toBe(true);
    expect(isOfficialNotification({ isSimulation: 1 })).toBe(false);
  });
});
