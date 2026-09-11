import { describe, expect, it } from "vitest";
import { compareValues, formatPeriodDisplay, isJune2026OrLater } from "./comparisons";
import { MACRO_DEFINITIONS, REGIONS } from "./macro";
import * as db from "./db";

describe("Macro Engine Comparisons & Freshness", () => {
  it("does not treat numeric formatting differences as a notification change", () => {
    expect(db.isMaterialNotificationChange(
      { value: "49.50", previousValue: "51.00", isSimulation: 0 },
      { value: "49.5", previousValue: "51", isSimulation: 0 },
    )).toBe(false);
  });

  it("does not treat a changed comparison baseline as a new release", () => {
    expect(db.isMaterialNotificationChange(
      { value: "0.61", previousValue: "-0.20", isSimulation: 0 },
      { value: "0.61", previousValue: "0.00", isSimulation: 0 },
    )).toBe(false);
  });

  it("detects a same-period value revision as a material notification change", () => {
    expect(db.isMaterialNotificationChange(
      { value: "49.50", previousValue: "51.00", isSimulation: 0 },
      { value: "49.60", previousValue: "51.00", isSimulation: 0 },
    )).toBe(true);
  });

  it("correctly evaluates percentage point changes for percentage indicators", () => {
    const comp = compareValues("% year-on-year", "3.30", "3.46");
    expect(comp).not.toBeNull();
    expect(comp?.direction).toBe("down");
    expect(comp?.label).toBe("-0.16 pp");
  });

  it("correctly evaluates index point changes", () => {
    const comp = compareValues("points", "51.50", "50.90");
    expect(comp).not.toBeNull();
    expect(comp?.direction).toBe("up");
    expect(comp?.label).toBe("+0.60 pts");
  });

  it("treats PMI index levels as point changes, not relative returns", () => {
    const comp = compareValues("index (50 = neutral)", "49.50", "51.00");
    expect(comp?.direction).toBe("down");
    expect(comp?.label).toBe("-1.50 pts");
  });

  it("correctly identifies June 2026 or later periods", () => {
    expect(isJune2026OrLater("2026-06")).toBe(true);
    expect(isJune2026OrLater("2026-07")).toBe(true);
    expect(isJune2026OrLater("2026-08")).toBe(true);
    expect(isJune2026OrLater("2026-09")).toBe(true);
    expect(isJune2026OrLater("202607")).toBe(true);
    expect(isJune2026OrLater("2026-05")).toBe(false);
    expect(isJune2026OrLater("2025-12")).toBe(false);
  });

  it("formats periods cleanly for display", () => {
    expect(formatPeriodDisplay("2026-07")).toBe("Jul 2026");
    expect(formatPeriodDisplay("202607")).toBe("Jul 2026");
    expect(formatPeriodDisplay("2026-08-01")).toBe("Aug 2026");
  });

  it("ensures all 8 expected global regions are defined with indicators", () => {
    expect(REGIONS).toHaveLength(8);
    expect(MACRO_DEFINITIONS.length).toBeGreaterThanOrEqual(38);

    for (const r of REGIONS) {
      const filtered = MACRO_DEFINITIONS.filter((d) => d.geography === r);
      expect(filtered.length).toBeGreaterThan(0);
    }
  });

  it("queries the database for Hong Kong macro dashboard with live records", async () => {
    const data = await db.getMacroDashboard("Hong Kong");
    expect(data.indicators.length).toBe(8);
    expect(data.freshnessSummary.freshCount).toBe(8);
    expect(data.freshnessSummary.percentage).toBe(100);

    const cpi = data.indicators.find((i) => i.key === "hk_cpi_yoy");
    expect(cpi).toBeDefined();
    expect(cpi?.latest).not.toBeNull();
    expect(isJune2026OrLater(cpi!.latest!.period)).toBe(true);
  });

  it("queries the cross-region update overview and vertical notification items", async () => {
    const overview = await db.getCrossRegionOverview();
    expect(overview.regions.length).toBe(8);
    expect(overview.totalNotifications).toBeGreaterThan(30);
    for (const region of overview.regions) {
      expect(region.freshCount).toBeLessThanOrEqual(region.indicatorCount);
      expect(region.notificationCount).toBeLessThanOrEqual(region.indicatorCount);
    }

    const notifications = await db.getUpdateNotifications({ limit: 10 });
    expect(notifications.length).toBeGreaterThan(0);
    expect(notifications[0]?.summary).toBeDefined();
    expect(notifications[0]?.implication).toBeDefined();
    for (let index = 1; index < notifications.length; index += 1) {
      const previous = notifications[index - 1]!;
      const current = notifications[index]!;
      expect(new Date(previous.updatedAt).getTime()).toBeGreaterThanOrEqual(
        new Date(current.updatedAt).getTime()
      );
    }
  });
});
