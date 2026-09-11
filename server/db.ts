import { and, desc, eq, gte, inArray, lte, lt } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  CalendarRefreshRun,
  EconomicCalendarEvent,
  InsertMacroIndicator,
  InsertMacroObservation,
  InsertUpdateNotification,
  InsertUser,
  calendarRefreshRuns,
  economicCalendarEvents,
  macroIndicators,
  macroObservations,
  monitoringConfigs,
  monitoringRuns,
  refreshRuns,
  updateNotifications,
  updateReportItems,
  updateReports,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";
import { compareValues, isJune2026OrLater } from "./comparisons";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;
  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;
  for (const field of textFields) {
    if (user[field] !== undefined) {
      values[field] = user[field] ?? null;
      updateSet[field] = user[field] ?? null;
    }
  }
  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function getMacroIndicators(geography?: string) {
  const db = await getDb();
  if (!db) return [];
  const query = db.select().from(macroIndicators);
  return geography && geography !== "All"
    ? query.where(eq(macroIndicators.geography, geography)).orderBy(macroIndicators.sortOrder)
    : query.orderBy(macroIndicators.sortOrder);
}

const periodKey = (period: string) => period.replace(/[^0-9]/g, "");

export async function getMacroDashboard(geography = "Hong Kong") {
  const db = await getDb();
  if (!db) return { indicators: [], lastRefresh: null, freshnessSummary: { freshCount: 0, totalCount: 0, minDate: "2026-06" } };

  const indicators = await getMacroIndicators(geography);
  const observations = await db.select().from(macroObservations).orderBy(desc(macroObservations.fetchedAt));

  const byIndicator = new Map<number, typeof observations>();
  for (const obs of observations) {
    const list = byIndicator.get(obs.indicatorId) ?? [];
    list.push(obs);
    byIndicator.set(obs.indicatorId, list);
  }

  const runs = await db.select().from(refreshRuns).orderBy(desc(refreshRuns.startedAt)).limit(1);

  let freshCount = 0;
  const cards = indicators.map((indicator) => {
    const history = (byIndicator.get(indicator.id) ?? [])
      .slice()
      .sort((a, b) => periodKey(b.period).localeCompare(periodKey(a.period)))
      .filter((obs, idx, arr) => arr.findIndex((c) => c.period === obs.period) === idx)
      .slice(0, 12);

    const latest = history[0] ?? null;
    const previous = history[1] ?? null;
    const comparison = latest && previous ? compareValues(indicator.unit, latest.value, previous.value) : null;
    const isFresh = latest ? isJune2026OrLater(latest.period) : false;
    if (isFresh) freshCount++;

    return {
      ...indicator,
      latest,
      previous,
      history,
      comparison,
      isFresh,
    };
  });

  return {
    indicators: cards,
    lastRefresh: runs[0] ?? null,
    freshnessSummary: {
      freshCount,
      totalCount: indicators.length,
      percentage: indicators.length ? Math.round((freshCount / indicators.length) * 100) : 0,
      minRequiredDate: "June 2026",
    },
  };
}

export async function recordRefreshRun(input: {
  status: string;
  indicatorsChecked: number;
  observationsSaved: number;
  message?: string;
  completedAt?: Date;
}) {
  const db = await getDb();
  if (!db) return null;
  return db.insert(refreshRuns).values(input);
}

export async function ensureMacroIndicators(definitions: Array<InsertMacroIndicator>) {
  const db = await getDb();
  if (!db) return 0;
  let inserted = 0;
  for (const def of definitions) {
    const existing = await db
      .select({ id: macroIndicators.id })
      .from(macroIndicators)
      .where(eq(macroIndicators.key, def.key))
      .limit(1);
    if (existing.length === 0) {
      await db.insert(macroIndicators).values(def);
      inserted += 1;
    } else {
      await db.update(macroIndicators).set(def).where(eq(macroIndicators.key, def.key));
    }
  }
  return inserted;
}

export async function saveMacroObservation(input: InsertMacroObservation) {
  const db = await getDb();
  if (!db) return false;
  const existing = await db
    .select({ id: macroObservations.id })
    .from(macroObservations)
    .where(and(eq(macroObservations.indicatorId, input.indicatorId), eq(macroObservations.period, input.period)))
    .limit(1);

  if (existing[0]) {
    await db.update(macroObservations).set(input).where(eq(macroObservations.id, existing[0].id));
  } else {
    await db.insert(macroObservations).values(input);
  }
  return true;
}

export async function saveUpdateNotifications(items: InsertUpdateNotification[]) {
  const db = await getDb();
  if (!db || items.length === 0) return { inserted: 0, revised: 0, unchanged: 0 };

  let inserted = 0;
  let revised = 0;
  let unchanged = 0;

  for (const item of items) {
    // Check if notification already exists for this indicator + period
    const existing = await db
      .select()
      .from(updateNotifications)
      .where(and(eq(updateNotifications.indicatorKey, item.indicatorKey), eq(updateNotifications.period, item.period)))
      .orderBy(desc(updateNotifications.updatedAt), desc(updateNotifications.id))
      .limit(1);

    if (existing[0]) {
      if (isMaterialNotificationChange(existing[0], item)) {
        await db.update(updateNotifications).set(item).where(eq(updateNotifications.id, existing[0].id));
        revised++;
      } else {
        unchanged++;
      }
    } else {
      await db.insert(updateNotifications).values(item);
      inserted++;
    }
  }
  return { inserted, revised, unchanged };
}

function normalizeComparableValue(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : String(value);
}

export function isMaterialNotificationChange(
  existing: Pick<typeof updateNotifications.$inferSelect, "value" | "previousValue" | "isSimulation">,
  incoming: Pick<typeof updateNotifications.$inferInsert, "value" | "previousValue" | "isSimulation">
) {
  // `previousValue` is a comparison baseline and can be revised by a source
  // without representing a new release. For report chronology, the released
  // value for the period is the event identity; only that value (or simulation
  // namespace) should re-surface an existing period as a revision.
  return normalizeComparableValue(existing.value) !== normalizeComparableValue(incoming.value)
    || Number(existing.isSimulation ?? 0) !== Number(incoming.isSimulation ?? 0);
}

export async function deleteNotificationsForIndicator(indicatorKey: string) {
  const db = await getDb();
  if (!db) return 0;
  const deleted = await db.delete(updateNotifications).where(eq(updateNotifications.indicatorKey, indicatorKey));
  return deleted[0]?.affectedRows ?? 0;
}

export async function getUpdateNotifications(filters?: { geography?: string; urgency?: string; limit?: number }) {
  const db = await getDb();
  if (!db) return [];

  const limitCount = filters?.limit ?? 50;
  let query = db
    .select()
    .from(updateNotifications)
    .orderBy(desc(updateNotifications.updatedAt), desc(updateNotifications.createdAt), desc(updateNotifications.id))
    .limit(limitCount);

  if (filters?.geography && filters.geography !== "All") {
    query = db
      .select()
      .from(updateNotifications)
      .where(eq(updateNotifications.geography, filters.geography))
      .orderBy(desc(updateNotifications.updatedAt), desc(updateNotifications.createdAt), desc(updateNotifications.id))
      .limit(limitCount) as any;
  }

  const rows = await query;
  return rows;
}

export async function getCrossRegionOverview() {
  const db = await getDb();
  if (!db) return { regions: [], totalNotifications: 0, highUrgencyCount: 0 };

  const allNotifications = await db
    .select()
    .from(updateNotifications)
    .orderBy(desc(updateNotifications.updatedAt), desc(updateNotifications.createdAt), desc(updateNotifications.id))
    .limit(100);

  const indicators = await db.select().from(macroIndicators);
  const byRegion = new Map<string, { total: number; fresh: number; indicators: number }>();

  for (const ind of indicators) {
    const cur = byRegion.get(ind.geography) ?? { total: 0, fresh: 0, indicators: 0 };
    cur.indicators += 1;
    byRegion.set(ind.geography, cur);
  }

  const notificationsByRegion = new Map<string, typeof allNotifications>();
  for (const notif of allNotifications) {
    const list = notificationsByRegion.get(notif.geography) ?? [];
    list.push(notif);
    notificationsByRegion.set(notif.geography, list);
  }

  const regionSummaries = Array.from(byRegion.entries()).map(([geography, stats]) => {
    const notifs = notificationsByRegion.get(geography) ?? [];
    // Synthetic release rows remain visible in the global update feed, but must
    // never inflate official regional surveillance counts such as 6/6 -> 7/6.
    const officialNotifs = latestOfficialNotificationPerIndicator(notifs.filter(isOfficialNotification));
    const freshNotifs = officialNotifs.filter((n) => n.isFresh === 1);
    return {
      geography,
      indicatorCount: stats.indicators,
      notificationCount: officialNotifs.length,
      freshCount: freshNotifs.length,
      latestUpdate: officialNotifs[0]?.updatedAt ?? null,
      topUpdate: officialNotifs[0] ?? null,
    };
  });

  const officialNotifications = latestOfficialNotificationPerIndicator(allNotifications.filter(isOfficialNotification));
  const highUrgencyCount = officialNotifications.filter((n) => n.urgency === "high").length;

  return {
    regions: regionSummaries,
    notifications: allNotifications,
    totalNotifications: officialNotifications.length,
    highUrgencyCount,
  };
}

export function isOfficialNotification(notification: { isSimulation?: number | null }) {
  return notification.isSimulation !== 1;
}

function latestOfficialNotificationPerIndicator<T extends { indicatorKey: string }>(notifications: T[]) {
  const latestByIndicator = new Map<string, T>();
  for (const notification of notifications) {
    if (!latestByIndicator.has(notification.indicatorKey)) {
      latestByIndicator.set(notification.indicatorKey, notification);
    }
  }
  return Array.from(latestByIndicator.values());
}

export async function getEconomicCalendarEvents(filters?: {
  region?: string;
  importance?: number;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
}) {
  const db = await getDb();
  if (!db) return [];

  const conditions = [];
  if (filters?.region && filters.region !== "All") {
    conditions.push(eq(economicCalendarEvents.region, filters.region));
  }
  if (filters?.importance) {
    conditions.push(eq(economicCalendarEvents.importance, filters.importance));
  }
  if (filters?.startDate) {
    conditions.push(gte(economicCalendarEvents.eventDate, filters.startDate));
  }
  if (filters?.endDate) {
    conditions.push(lte(economicCalendarEvents.eventDate, filters.endDate));
  }

  const query = db
    .select()
    .from(economicCalendarEvents)
    .orderBy(desc(economicCalendarEvents.eventDate), desc(economicCalendarEvents.importance))
    .limit(Math.min(Math.max(filters?.limit ?? 100, 1), 500));

  return conditions.length ? query.where(and(...conditions)) : query;
}

export async function saveEconomicCalendarEvents(items: Array<Omit<EconomicCalendarEvent, "id" | "createdAt" | "updatedAt">>) {
  const db = await getDb();
  if (!db || items.length === 0) return 0;

  for (const item of items) {
    await db.insert(economicCalendarEvents).values(item).onDuplicateKeyUpdate({
      set: {
        country: item.country,
        region: item.region,
        category: item.category,
        event: item.event,
        reference: item.reference,
        referenceDate: item.referenceDate,
        eventDate: item.eventDate,
        source: item.source,
        sourceUrl: item.sourceUrl,
        actual: item.actual,
        previous: item.previous,
        forecast: item.forecast,
        teForecast: item.teForecast,
        providerUrl: item.providerUrl,
        dateSpan: item.dateSpan,
        importance: item.importance,
        providerLastUpdate: item.providerLastUpdate,
        revised: item.revised,
        currency: item.currency,
        unit: item.unit,
        ticker: item.ticker,
        symbol: item.symbol,
        reconciliationStatus: item.reconciliationStatus,
        surpriseLabel: item.surpriseLabel,
        retrievedAt: item.retrievedAt,
      },
    });
  }
  return items.length;
}

export async function recordCalendarRefreshRun(input: {
  status: string;
  eventsFetched: number;
  eventsSaved: number;
  countries?: string;
  errorMessage?: string;
  completedAt?: Date;
}) {
  const db = await getDb();
  if (!db) return null;
  return db.insert(calendarRefreshRuns).values(input);
}

export async function getLatestCalendarRefreshRun(): Promise<CalendarRefreshRun | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(calendarRefreshRuns).orderBy(desc(calendarRefreshRuns.startedAt)).limit(1);
  return rows[0] ?? null;
}


export async function listUpdateReports(limit = 20) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(updateReports).orderBy(desc(updateReports.generatedAt), desc(updateReports.id)).limit(Math.min(Math.max(limit, 1), 100));
}

export async function getUpdateReport(reportId: number) {
  const db = await getDb();
  if (!db) return null;
  const reports = await db.select().from(updateReports).where(eq(updateReports.id, reportId)).limit(1);
  if (!reports[0]) return null;
  const items = await db.select().from(updateReportItems).where(eq(updateReportItems.reportId, reportId)).orderBy(desc(updateReportItems.effectiveUpdatedAt), desc(updateReportItems.id));
  return { report: reports[0], items };
}

export async function createUpdateReport(input: {
  report: typeof updateReports.$inferInsert;
  items: Array<Omit<typeof updateReportItems.$inferInsert, "reportId">>;
}) {
  const db = await getDb();
  if (!db) return null;
  await db.insert(updateReports).values(input.report);
  const generatedAt = input.report.generatedAt;
  if (!generatedAt) return null;
  const insertedReports = await db
    .select({ id: updateReports.id })
    .from(updateReports)
    .orderBy(desc(updateReports.id))
    .limit(1);
  const reportId = insertedReports[0]?.id;
  if (!reportId) return null;
  if (input.items.length > 0) {
    await db.insert(updateReportItems).values(input.items.map((item) => ({ ...item, reportId })));
  }
  return getUpdateReport(reportId);
}

export async function getNotificationsForReport(input: {
  windowStart: Date;
  windowEnd: Date;
  geography?: string;
  category?: string;
  urgency?: string;
}) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select().from(updateNotifications).orderBy(desc(updateNotifications.updatedAt), desc(updateNotifications.id)).limit(5000);
  return rows.filter((row) => {
    if (!isOfficialNotification(row)) return false;
    const effective = new Date(row.updatedAt).getTime();
    const inWindow = effective >= input.windowStart.getTime() && effective <= input.windowEnd.getTime();
    const regionMatch = !input.geography || input.geography === "All" || row.geography === input.geography;
    const categoryMatch = !input.category || input.category === "All" || row.category === input.category;
    const urgencyMatch = !input.urgency || input.urgency === "All" || row.urgency === input.urgency;
    return inWindow && regionMatch && categoryMatch && urgencyMatch;
  });
}

export async function getMonitoringConfigs() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(monitoringConfigs).orderBy(monitoringConfigs.geography, monitoringConfigs.label);
}

export async function ensureMonitoringConfig(input: typeof monitoringConfigs.$inferInsert) {
  const db = await getDb();
  if (!db) return null;
  const existing = await db.select().from(monitoringConfigs).where(eq(monitoringConfigs.indicatorKey, input.indicatorKey)).limit(1);
  if (existing[0]) {
    return existing[0];
  }
  await db.insert(monitoringConfigs).values(input);
  const created = await db.select().from(monitoringConfigs).where(eq(monitoringConfigs.indicatorKey, input.indicatorKey)).limit(1);
  return created[0] ?? null;
}

export async function updateMonitoringConfig(indicatorKey: string, input: Partial<typeof monitoringConfigs.$inferInsert>) {
  const db = await getDb();
  if (!db) return null;
  await db.update(monitoringConfigs).set(input).where(eq(monitoringConfigs.indicatorKey, indicatorKey));
  const rows = await db.select().from(monitoringConfigs).where(eq(monitoringConfigs.indicatorKey, indicatorKey)).limit(1);
  return rows[0] ?? null;
}

export async function recordMonitoringRun(input: typeof monitoringRuns.$inferInsert) {
  const db = await getDb();
  if (!db) return null;
  await db.insert(monitoringRuns).values(input);
  return updateMonitoringConfig(input.indicatorKey, {
    lastCheckedAt: input.checkedAt ?? new Date(),
    lastStatus: input.status,
    lastError: input.status === "error" ? input.message ?? null : null,
    ...(input.detected ? { lastDetectedAt: input.checkedAt ?? new Date(), lastDetectedPeriod: input.period ?? null, lastDetectedValue: input.value ?? null } : {}),
  });
}

export async function getMonitoringRuns(limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(monitoringRuns).orderBy(desc(monitoringRuns.checkedAt), desc(monitoringRuns.id)).limit(Math.min(Math.max(limit, 1), 200));
}

export async function deleteSimulationData() {
  const db = await getDb();
  if (!db) return { observations: 0, notifications: 0, reportItems: 0 };
  const observations = await db.delete(macroObservations).where(eq(macroObservations.isSimulation, 1));
  const notifications = await db.delete(updateNotifications).where(eq(updateNotifications.isSimulation, 1));
  const reportItems = await db.delete(updateReportItems).where(eq(updateReportItems.isSimulation, 1));
  return { observations: Number((observations as any).affectedRows ?? 0), notifications: Number((notifications as any).affectedRows ?? 0), reportItems: Number((reportItems as any).affectedRows ?? 0) };
}
