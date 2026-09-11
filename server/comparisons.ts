export function compareValues(unit: string, latestValue: string | number, previousValue: string | number) {
  const latest = Number(latestValue);
  const previous = Number(previousValue);
  if (!Number.isFinite(latest) || !Number.isFinite(previous)) return null;

  const absolute = latest - previous;
  const relative = previous === 0 ? null : (absolute / Math.abs(previous)) * 100;
  // Index levels (including PMI, where 50 is neutral) should be compared in
  // points. Relative percentages make a PMI move look like a return and can
  // mislead portfolio interpretation.
  const pointBased = unit.includes("%") || unit.includes("points") || unit.includes("pts") || unit.includes("index");

  return {
    absolute,
    relative,
    direction: absolute > 0.0001 ? ("up" as const) : absolute < -0.0001 ? ("down" as const) : ("unchanged" as const),
    label: pointBased
      ? `${absolute >= 0 ? "+" : ""}${absolute.toFixed(2)} ${unit.includes("%") ? "pp" : "pts"}`
      : relative === null
        ? "n/a"
        : `${relative >= 0 ? "+" : ""}${relative.toFixed(2)}%`,
  };
}

export function formatPeriodDisplay(period: string): string {
  if (!period) return "";
  const cleaned = period.trim();
  // YYYY-MM
  if (/^\d{4}-\d{2}$/.test(cleaned)) {
    const [y, m] = cleaned.split("-");
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthIdx = parseInt(m, 10) - 1;
    return `${monthNames[monthIdx] || m} ${y}`;
  }
  // YYYYMM
  if (/^\d{6}$/.test(cleaned)) {
    const y = cleaned.slice(0, 4);
    const m = cleaned.slice(4, 6);
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthIdx = parseInt(m, 10) - 1;
    return `${monthNames[monthIdx] || m} ${y}`;
  }
  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    const [y, m, d] = cleaned.split("-");
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthIdx = parseInt(m, 10) - 1;
    return `${monthNames[monthIdx] || m} ${y}`;
  }
  return cleaned;
}

export function isJune2026OrLater(period: string): boolean {
  if (!period) return false;
  const digits = period.replace(/[^0-9]/g, "");
  if (digits.length >= 6) {
    const ym = parseInt(digits.slice(0, 6), 10);
    return ym >= 202606;
  }
  return false;
}
