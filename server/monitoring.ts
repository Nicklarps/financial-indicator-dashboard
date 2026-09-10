import * as db from "./db";
import { refreshMacroData } from "./macro";

export const RELEASE_MONITOR_TARGETS = [
  {
    indicatorKey: "us_cpi_yoy",
    geography: "United States",
    label: "US CPI Inflation",
    windowStart: new Date("2026-09-11T12:00:00.000Z"),
    windowEnd: new Date("2026-09-11T15:00:00.000Z"),
  },
  {
    indicatorKey: "uk_industrial_production_yoy",
    geography: "United Kingdom",
    label: "UK Industrial Production",
    windowStart: new Date("2026-09-11T06:00:00.000Z"),
    windowEnd: new Date("2026-09-11T08:30:00.000Z"),
  },
] as const;

export async function ensureReleaseMonitorConfigs() {
  for (const target of RELEASE_MONITOR_TARGETS) {
    await db.ensureMonitoringConfig({
      indicatorKey: target.indicatorKey,
      geography: target.geography,
      label: target.label,
      enabled: 1,
      windowStart: target.windowStart,
      windowEnd: target.windowEnd,
      cadenceSeconds: 300,
      lastStatus: "never",
    });
  }
  return db.getMonitoringConfigs();
}

export async function getReleaseMonitoringStatus() {
  await ensureReleaseMonitorConfigs();
  return {
    targets: await db.getMonitoringConfigs(),
    runs: await db.getMonitoringRuns(30),
  };
}

export async function runReleaseMonitor(indicatorKey?: string, respectReleaseWindow = false) {
  await ensureReleaseMonitorConfigs();
  const targets = RELEASE_MONITOR_TARGETS.filter((target) => !indicatorKey || target.indicatorKey === indicatorKey);
  const results = [];

  for (const target of targets) {
    const now = Date.now();
    if (respectReleaseWindow && (now < target.windowStart.getTime() || now > target.windowEnd.getTime())) {
      results.push({ indicatorKey: target.indicatorKey, status: "skipped" as const, detected: false, period: null, value: null, message: `${target.label} is outside its configured release window.` });
      continue;
    }
    const before = await db.getMacroDashboard(target.geography);
    const beforeCard = before.indicators.find((indicator) => indicator.key === target.indicatorKey);
    try {
      await refreshMacroData(target.geography);
      const after = await db.getMacroDashboard(target.geography);
      const afterCard = after.indicators.find((indicator) => indicator.key === target.indicatorKey);
      const beforeLatest = beforeCard?.latest;
      const afterLatest = afterCard?.latest;
      const detected = Boolean(afterLatest && (!beforeLatest || beforeLatest.period !== afterLatest.period || beforeLatest.value !== afterLatest.value));
      const message = detected
        ? `${target.label} changed to ${afterLatest?.value ?? "unknown"} for ${afterLatest?.period ?? "unknown period"}.`
        : `${target.label} checked; no new period or value detected.`;
      await db.recordMonitoringRun({
        indicatorKey: target.indicatorKey,
        status: "success",
        detected: detected ? 1 : 0,
        period: afterLatest?.period ?? null,
        value: afterLatest?.value ?? null,
        message,
        checkedAt: new Date(),
      });
      results.push({ indicatorKey: target.indicatorKey, status: "success" as const, detected, period: afterLatest?.period ?? null, value: afterLatest?.value ?? null, message });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown monitoring failure";
      await db.recordMonitoringRun({ indicatorKey: target.indicatorKey, status: "error", detected: 0, message, checkedAt: new Date() });
      results.push({ indicatorKey: target.indicatorKey, status: "error" as const, detected: false, period: null, value: null, message });
    }
  }

  return { checkedAt: new Date().toISOString(), results };
}
