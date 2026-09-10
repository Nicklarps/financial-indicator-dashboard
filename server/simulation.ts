import * as db from "./db";
import { MACRO_DEFINITIONS } from "./macro";

const SIMULATION_KEY = "us-cpi-release-demo";
const SIMULATION_PERIOD = "SIM-2026-08";

async function ensureUsCpiIndicator() {
  await db.ensureMacroIndicators(MACRO_DEFINITIONS);
  const indicators = await db.getMacroIndicators("United States");
  const indicator = indicators.find((item) => item.key === "us_cpi_yoy");
  if (!indicator) throw new Error("US CPI indicator is not configured");
  return indicator;
}

export async function simulateUsCpiRelease(revision = false) {
  const indicator = await ensureUsCpiIndicator();
  const value = revision ? "3.50" : "3.40";
  const previousValue = revision ? "3.40" : "3.30";
  const now = new Date();
  const sourceUrl = "https://www.bls.gov/schedule/news_release/cpi.htm";
  await db.saveMacroObservation({
    indicatorId: indicator.id,
    period: SIMULATION_PERIOD,
    releasePeriod: "August 2026",
    value,
    previousValue,
    sourceUrl,
    status: "live",
    note: revision ? "Synthetic revision for dashboard testing." : "Synthetic US CPI release for dashboard testing.",
    isSimulation: 1,
    simulationKey: SIMULATION_KEY,
    fetchedAt: now,
  });
  await db.saveUpdateNotifications([{
    indicatorId: indicator.id,
    geography: "United States",
    indicatorKey: indicator.key,
    indicatorLabel: "CPI Inflation (Simulation)",
    category: indicator.category,
    period: SIMULATION_PERIOD,
    value,
    previousValue,
    changeLabel: `+${(Number(value) - Number(previousValue)).toFixed(2)} pp`,
    direction: "up",
    urgency: "high",
    summary: revision ? "Synthetic US CPI revision received; the simulated headline inflation rate was revised upward." : "Synthetic US CPI release received; the simulated headline inflation rate accelerated.",
    implication: "Simulation only: tests the feed’s recency, NEW badge, and revision behavior without changing official data.",
    sourceName: "Simulation — BLS CPI",
    sourceUrl,
    isFresh: 1,
    isSimulation: 1,
    simulationKey: SIMULATION_KEY,
    idempotencyKey: `${SIMULATION_KEY}:${SIMULATION_PERIOD}:${value}`,
    createdAt: now,
    updatedAt: now,
  }]);
  return { simulationKey: SIMULATION_KEY, period: SIMULATION_PERIOD, value, revision, updatedAt: now.toISOString() };
}

export async function resetSimulation() {
  return db.deleteSimulationData();
}
