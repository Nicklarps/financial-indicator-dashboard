import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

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

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Macro Indicator definition table
 */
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

/**
 * Monthly or periodic observation records
 */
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
  fetchedAt: timestamp("fetchedAt").defaultNow().notNull(),
});

/**
 * Audit log of refresh runs
 */
export const refreshRuns = mysqlTable("refreshRuns", {
  id: int("id").autoincrement().primaryKey(),
  status: varchar("status", { length: 30 }).notNull(),
  indicatorsChecked: int("indicatorsChecked").notNull().default(0),
  observationsSaved: int("observationsSaved").notNull().default(0),
  message: text("message"),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
});

/**
 * Notification feed items across all regions
 */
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
  direction: varchar("direction", { length: 20 }), // "up", "down", "unchanged"
  urgency: varchar("urgency", { length: 20 }).default("routine"), // "high", "medium", "routine"
  summary: text("summary").notNull(),
  implication: text("implication"),
  sourceName: varchar("sourceName", { length: 160 }).notNull(),
  sourceUrl: text("sourceUrl").notNull(),
  isFresh: int("isFresh").default(1), // 1 if >= June 2026
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type MacroIndicator = typeof macroIndicators.$inferSelect;
export type InsertMacroIndicator = typeof macroIndicators.$inferInsert;
export type MacroObservation = typeof macroObservations.$inferSelect;
export type InsertMacroObservation = typeof macroObservations.$inferInsert;
export type RefreshRun = typeof refreshRuns.$inferSelect;
export type UpdateNotification = typeof updateNotifications.$inferSelect;
export type InsertUpdateNotification = typeof updateNotifications.$inferInsert;
