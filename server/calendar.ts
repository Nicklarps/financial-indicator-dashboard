import * as db from "./db";
import { ENV } from "./_core/env";
import {
  CALENDAR_COUNTRIES,
  fetchTradingEconomicsCalendar,
  normalizeCalendarRecord,
} from "./tradingEconomics";

export type CalendarRefreshInput = {
  startDate?: Date;
  endDate?: Date;
  countries?: readonly string[];
};

function defaultStartDate() {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - 2);
  return date;
}

function defaultEndDate() {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + 21);
  return date;
}

export async function refreshEconomicCalendar(input: CalendarRefreshInput = {}) {
  const startedAt = new Date();
  const countries = input.countries?.length ? input.countries : CALENDAR_COUNTRIES;
  const countryLabel = countries.join(", ");

  if (!ENV.tradingEconomicsApiKey) {
    await db.recordCalendarRefreshRun({
      status: "unavailable",
      eventsFetched: 0,
      eventsSaved: 0,
      countries: countryLabel,
      errorMessage: "TRADING_ECONOMICS_API_KEY is not configured on the server.",
      completedAt: new Date(),
    });
    throw new Error("Trading Economics API key is not configured. Add it as a server secret before refreshing the calendar.");
  }

  try {
    const records = await fetchTradingEconomicsCalendar({
      startDate: input.startDate ?? defaultStartDate(),
      endDate: input.endDate ?? defaultEndDate(),
      countries,
    });
    const retrievedAt = new Date();
    const normalized = records
      .map((record) => normalizeCalendarRecord(record, retrievedAt))
      .filter((item): item is NonNullable<typeof item> => item !== null);
    const eventsSaved = await db.saveEconomicCalendarEvents(normalized);
    await db.recordCalendarRefreshRun({
      status: "success",
      eventsFetched: records.length,
      eventsSaved,
      countries: countryLabel,
      completedAt: new Date(),
    });

    return {
      status: "success" as const,
      eventsFetched: records.length,
      eventsSaved,
      startedAt,
      completedAt: new Date(),
      startDate: input.startDate ?? defaultStartDate(),
      endDate: input.endDate ?? defaultEndDate(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown calendar refresh failure";
    await db.recordCalendarRefreshRun({
      status: "error",
      eventsFetched: 0,
      eventsSaved: 0,
      countries: countryLabel,
      errorMessage: message,
      completedAt: new Date(),
    });
    throw error;
  }
}

export async function getEconomicCalendarStatus() {
  return {
    provider: "Trading Economics",
    configured: Boolean(ENV.tradingEconomicsApiKey),
    endpoint: "calendar/country/{country}/{start}/{end}",
    supportedRegions: ["Mainland China", "United Kingdom", "United States", "Japan", "Euro area", "Germany", "France"],
    latestRefresh: await db.getLatestCalendarRefreshRun(),
  };
}
