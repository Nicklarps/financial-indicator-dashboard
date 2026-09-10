import * as db from "./db";

export type ReportFilters = {
  geography?: string;
  category?: string;
  urgency?: string;
  title?: string;
};

export function getRolling30DayWindow(windowEnd = new Date()) {
  return {
    windowStart: new Date(windowEnd.getTime() - 30 * 24 * 60 * 60 * 1000),
    windowEnd,
  };
}

function reportSummary(items: Array<{ geography: string; urgency: string | null; indicatorLabel: string }>) {
  if (items.length === 0) return "No stored update notifications fell inside this rolling 30-day window.";
  const regions = new Set(items.map((item) => item.geography));
  const high = items.filter((item) => item.urgency === "high").length;
  const latest = items[0]?.indicatorLabel ?? "the latest indicator";
  return `${items.length} update${items.length === 1 ? "" : "s"} across ${regions.size} region${regions.size === 1 ? "" : "s"}; ${high} high-urgency update${high === 1 ? "" : "s"}. Most recently updated: ${latest}.`;
}

export async function generateManualUpdateReport(filters: ReportFilters = {}) {
  const { windowStart, windowEnd } = getRolling30DayWindow(new Date());
  const rows = await db.getNotificationsForReport({
    windowStart,
    windowEnd,
    geography: filters.geography,
    category: filters.category,
    urgency: filters.urgency,
  });

  const reportItems = rows.map((row) => ({
    notificationId: row.id,
    geography: row.geography,
    indicatorKey: row.indicatorKey,
    indicatorLabel: row.indicatorLabel,
    category: row.category,
    period: row.period,
    value: row.value,
    previousValue: row.previousValue,
    changeLabel: row.changeLabel,
    direction: row.direction,
    urgency: row.urgency,
    summary: row.summary,
    implication: row.implication,
    sourceName: row.sourceName,
    sourceUrl: row.sourceUrl,
    effectiveUpdatedAt: new Date(row.updatedAt),
    isSimulation: row.isSimulation ?? 0,
  }));

  const summary = reportSummary(reportItems);
  const report = await db.createUpdateReport({
    report: {
      title: filters.title?.trim() || `Macro Update Report — ${windowStart.toISOString().slice(0, 10)} to ${windowEnd.toISOString().slice(0, 10)}`,
      geography: filters.geography || "All",
      category: filters.category || "All",
      urgency: filters.urgency || "All",
      windowStart,
      windowEnd,
      generatedAt: windowEnd,
      status: "complete",
      totalUpdates: reportItems.length,
      highUrgencyUpdates: reportItems.filter((item) => item.urgency === "high").length,
      regionsAffected: new Set(reportItems.map((item) => item.geography)).size,
      latestIndicator: reportItems[0]?.indicatorLabel ?? null,
      summary,
      payload: JSON.stringify({ generatedAt: windowEnd.toISOString(), windowStart: windowStart.toISOString(), windowEnd: windowEnd.toISOString(), filters, items: reportItems }),
    },
    items: reportItems,
  });

  return report;
}

export function reportToMarkdown(report: NonNullable<Awaited<ReturnType<typeof db.getUpdateReport>>>) {
  const { report: metadata, items } = report;
  const lines = [
    `# ${metadata.title}`,
    "",
    `**Generated:** ${new Date(metadata.generatedAt).toISOString()}`,
    `**Window:** ${new Date(metadata.windowStart).toISOString()} → ${new Date(metadata.windowEnd).toISOString()}`,
    `**Filters:** ${metadata.geography} / ${metadata.category} / ${metadata.urgency}`,
    "",
    `## Executive summary\n\n${metadata.summary}`,
    "",
    `- Total updates: ${metadata.totalUpdates}`,
    `- High urgency: ${metadata.highUrgencyUpdates}`,
    `- Regions affected: ${metadata.regionsAffected}`,
    "",
    "## Updates",
    "",
    "| Updated | Region | Indicator | Period | Value | Change | Urgency | Source |",
    "|---|---|---|---|---:|---|---|---|",
  ];
  for (const item of items) {
    lines.push(`| ${new Date(item.effectiveUpdatedAt).toISOString()} | ${item.geography} | ${item.indicatorLabel} | ${item.period} | ${item.value} | ${item.changeLabel ?? "—"} | ${item.urgency ?? "routine"} | [${item.sourceName}](${item.sourceUrl}) |`);
  }
  return lines.join("\n");
}
