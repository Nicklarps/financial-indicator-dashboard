import { int, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const macroIndicators = mysqlTable("macroIndicators", {
  id: int("id").autoincrement().primaryKey(),
  key: varchar("key", { length: 80 }).notNull().unique(),
  label: varchar("label", { length: 160 }).notNull(),
  geography: varchar("geography", { length: 80 }).notNull(),
  category: varchar("category", { length: 60 }).notNull(),
  unit: varchar("unit", { length: 80 }).notNull(),
  frequency: varchar("frequency", { length: 80 }).notNull(),
  interpretation: text("interpretation").notNull(),
  sourceName: varchar("sourceName", { length: 160 }).notNull(),
  sourceUrl: text("sourceUrl").notNull(),
  providerUrl: text("providerUrl").notNull(),
  sortOrder: int("sortOrder").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const macroObservations = mysqlTable("macroObservations", {
  id: int("id").autoincrement().primaryKey(),
  indicatorId: int("indicatorId").notNull(),
  period: varchar("period", { length: 60 }).notNull(),
  releasePeriod: varchar("releasePeriod", { length: 60 }),
  value: varchar("value", { length: 40 }).notNull(),
  previousValue: varchar("previousValue", { length: 40 }),
  releaseDate: timestamp("releaseDate"),
  sourceUrl: text("sourceUrl").notNull(),
  status: varchar("status", { length: 30 }).notNull().default("live"),
  note: text("note"),
  isSimulation: int("isSimulation").notNull().default(0),
  simulationKey: varchar("simulationKey", { length: 120 }),
  fetchedAt: timestamp("fetchedAt").defaultNow().notNull(),
});

export const refreshRuns = mysqlTable("refreshRuns", {
  id: int("id").autoincrement().primaryKey(),
  status: varchar("status", { length: 30 }).notNull(),
  indicatorsChecked: int("indicatorsChecked").notNull().default(0),
  observationsSaved: int("observationsSaved").notNull().default(0),
  message: text("message"),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
});

export const updateNotifications = mysqlTable("updateNotifications", {
  id: int("id").autoincrement().primaryKey(),
  indicatorId: int("indicatorId").notNull(),
  geography: varchar("geography", { length: 40 }).notNull(),
  indicatorKey: varchar("indicatorKey", { length: 80 }).notNull(),
  indicatorLabel: varchar("indicatorLabel", { length: 160 }).notNull(),
  category: varchar("category", { length: 60 }).notNull(),
  period: varchar("period", { length: 30 }).notNull(),
  value: varchar("value", { length: 40 }).notNull(),
  previousValue: varchar("previousValue", { length: 40 }),
  changeLabel: varchar("changeLabel", { length: 60 }),
  direction: varchar("direction", { length: 20 }),
  urgency: varchar("urgency", { length: 20 }).default("routine"),
  summary: text("summary").notNull(),
  implication: text("implication"),
  sourceName: varchar("sourceName", { length: 160 }).notNull(),
  sourceUrl: text("sourceUrl").notNull(),
  isFresh: int("isFresh").default(1),
  isSimulation: int("isSimulation").notNull().default(0),
  simulationKey: varchar("simulationKey", { length: 120 }),
  idempotencyKey: varchar("idempotencyKey", { length: 180 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  indicatorPeriodUnique: uniqueIndex("updateNotifications_indicator_period_unique").on(table.indicatorKey, table.period),
}));

export const economicCalendarEvents = mysqlTable("economicCalendarEvents", {
  id: int("id").autoincrement().primaryKey(),
  calendarId: varchar("calendarId", { length: 64 }).notNull().unique(),
  country: varchar("country", { length: 80 }).notNull(),
  region: varchar("region", { length: 80 }).notNull(),
  category: varchar("category", { length: 120 }).notNull(),
  event: varchar("event", { length: 180 }).notNull(),
  reference: varchar("reference", { length: 40 }),
  referenceDate: timestamp("referenceDate"),
  eventDate: timestamp("eventDate").notNull(),
  source: varchar("source", { length: 180 }),
  sourceUrl: text("sourceUrl"),
  actual: varchar("actual", { length: 80 }),
  previous: varchar("previous", { length: 80 }),
  forecast: varchar("forecast", { length: 80 }),
  teForecast: varchar("teForecast", { length: 80 }),
  providerUrl: text("providerUrl"),
  dateSpan: varchar("dateSpan", { length: 20 }),
  importance: int("importance"),
  providerLastUpdate: timestamp("providerLastUpdate"),
  revised: varchar("revised", { length: 80 }),
  currency: varchar("currency", { length: 20 }),
  unit: varchar("unit", { length: 40 }),
  ticker: varchar("ticker", { length: 100 }),
  symbol: varchar("symbol", { length: 100 }),
  reconciliationStatus: varchar("reconciliationStatus", { length: 30 }).notNull().default("live-preliminary"),
  surpriseLabel: varchar("surpriseLabel", { length: 80 }),
  retrievedAt: timestamp("retrievedAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const calendarRefreshRuns = mysqlTable("calendarRefreshRuns", {
  id: int("id").autoincrement().primaryKey(),
  status: varchar("status", { length: 30 }).notNull(),
  eventsFetched: int("eventsFetched").notNull().default(0),
  eventsSaved: int("eventsSaved").notNull().default(0),
  countries: text("countries"),
  errorMessage: text("errorMessage"),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
});

export const updateReports = mysqlTable("updateReports", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 180 }).notNull(),
  geography: varchar("geography", { length: 80 }).notNull().default("All"),
  category: varchar("category", { length: 80 }).notNull().default("All"),
  urgency: varchar("urgency", { length: 30 }).notNull().default("All"),
  windowStart: timestamp("windowStart").notNull(),
  windowEnd: timestamp("windowEnd").notNull(),
  generatedAt: timestamp("generatedAt").defaultNow().notNull(),
  status: varchar("status", { length: 30 }).notNull().default("complete"),
  totalUpdates: int("totalUpdates").notNull().default(0),
  highUrgencyUpdates: int("highUrgencyUpdates").notNull().default(0),
  regionsAffected: int("regionsAffected").notNull().default(0),
  latestIndicator: varchar("latestIndicator", { length: 180 }),
  summary: text("summary").notNull(),
  payload: text("payload"),
});

export const updateReportItems = mysqlTable("updateReportItems", {
  id: int("id").autoincrement().primaryKey(),
  reportId: int("reportId").notNull(),
  notificationId: int("notificationId"),
  geography: varchar("geography", { length: 80 }).notNull(),
  indicatorKey: varchar("indicatorKey", { length: 80 }).notNull(),
  indicatorLabel: varchar("indicatorLabel", { length: 160 }).notNull(),
  category: varchar("category", { length: 60 }).notNull(),
  period: varchar("period", { length: 60 }).notNull(),
  value: varchar("value", { length: 40 }).notNull(),
  previousValue: varchar("previousValue", { length: 40 }),
  changeLabel: varchar("changeLabel", { length: 60 }),
  direction: varchar("direction", { length: 20 }),
  urgency: varchar("urgency", { length: 20 }),
  summary: text("summary").notNull(),
  implication: text("implication"),
  sourceName: varchar("sourceName", { length: 160 }).notNull(),
  sourceUrl: text("sourceUrl").notNull(),
  effectiveUpdatedAt: timestamp("effectiveUpdatedAt").notNull(),
  isSimulation: int("isSimulation").notNull().default(0),
});

export const monitoringConfigs = mysqlTable("monitoringConfigs", {
  id: int("id").autoincrement().primaryKey(),
  indicatorKey: varchar("indicatorKey", { length: 80 }).notNull().unique(),
  geography: varchar("geography", { length: 80 }).notNull(),
  label: varchar("label", { length: 160 }).notNull(),
  enabled: int("enabled").notNull().default(1),
  windowStart: timestamp("windowStart"),
  windowEnd: timestamp("windowEnd"),
  cadenceSeconds: int("cadenceSeconds").notNull().default(300),
  scheduleTaskUid: varchar("scheduleTaskUid", { length: 80 }),
  lastCheckedAt: timestamp("lastCheckedAt"),
  lastDetectedAt: timestamp("lastDetectedAt"),
  lastDetectedPeriod: varchar("lastDetectedPeriod", { length: 60 }),
  lastDetectedValue: varchar("lastDetectedValue", { length: 80 }),
  lastStatus: varchar("lastStatus", { length: 30 }).notNull().default("never"),
  lastError: text("lastError"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const monitoringRuns = mysqlTable("monitoringRuns", {
  id: int("id").autoincrement().primaryKey(),
  indicatorKey: varchar("indicatorKey", { length: 80 }).notNull(),
  status: varchar("status", { length: 30 }).notNull(),
  detected: int("detected").notNull().default(0),
  period: varchar("period", { length: 60 }),
  value: varchar("value", { length: 80 }),
  message: text("message"),
  checkedAt: timestamp("checkedAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type MacroIndicator = typeof macroIndicators.$inferSelect;
export type InsertMacroIndicator = typeof macroIndicators.$inferInsert;
export type MacroObservation = typeof macroObservations.$inferSelect;
export type InsertMacroObservation = typeof macroObservations.$inferInsert;
export type RefreshRun = typeof refreshRuns.$inferSelect;
export type UpdateNotification = typeof updateNotifications.$inferSelect;
export type InsertUpdateNotification = typeof updateNotifications.$inferInsert;
export type EconomicCalendarEvent = typeof economicCalendarEvents.$inferSelect;
export type InsertEconomicCalendarEvent = typeof economicCalendarEvents.$inferInsert;
export type CalendarRefreshRun = typeof calendarRefreshRuns.$inferSelect;
export type UpdateReport = typeof updateReports.$inferSelect;
export type InsertUpdateReport = typeof updateReports.$inferInsert;
export type UpdateReportItem = typeof updateReportItems.$inferSelect;
export type InsertUpdateReportItem = typeof updateReportItems.$inferInsert;
export type MonitoringConfig = typeof monitoringConfigs.$inferSelect;
export type MonitoringRun = typeof monitoringRuns.$inferSelect;
