import { ENV } from "./_core/env";

export const TRADING_ECONOMICS_BASE = "https://api.tradingeconomics.com";

export const CALENDAR_COUNTRIES = [
  "china",
  "united kingdom",
  "united states",
  "japan",
  "euro area",
  "germany",
  "france",
] as const;

export type CalendarCountry = (typeof CALENDAR_COUNTRIES)[number];

export type TradingEconomicsCalendarRecord = {
  CalendarId?: string | number;
  Date?: string;
  Country?: string;
  Category?: string;
  Event?: string;
  Reference?: string;
  ReferenceDate?: string;
  Source?: string;
  SourceURL?: string;
  Actual?: string;
  Previous?: string;
  Forecast?: string;
  TEForecast?: string;
  URL?: string;
  DateSpan?: string | number;
  Importance?: string | number;
  LastUpdate?: string;
  Revised?: string;
  Currency?: string;
  Unit?: string;
  Ticker?: string;
  Symbol?: string;
};

export type NormalizedCalendarEvent = {
  calendarId: string;
  country: string;
  region: string;
  category: string;
  event: string;
  reference: string | null;
  referenceDate: Date | null;
  eventDate: Date;
  source: string | null;
  sourceUrl: string | null;
  actual: string | null;
  previous: string | null;
  forecast: string | null;
  teForecast: string | null;
  providerUrl: string | null;
  dateSpan: string | null;
  importance: number | null;
  providerLastUpdate: Date | null;
  revised: string | null;
  currency: string | null;
  unit: string | null;
  ticker: string | null;
  symbol: string | null;
  reconciliationStatus: "verified" | "live-preliminary" | "revised" | "source-mismatch" | "unavailable";
  surpriseLabel: string | null;
  retrievedAt: Date;
};

const REGION_BY_COUNTRY: Record<string, string> = {
  china: "Mainland China",
  "mainland china": "Mainland China",
  "united kingdom": "United Kingdom",
  uk: "United Kingdom",
  "united states": "United States",
  usa: "United States",
  japan: "Japan",
  "euro area": "Euro area",
  "european union": "Euro area",
  germany: "Germany",
  france: "France",
};

const clean = (value: unknown): string | null => {
  if (value === undefined || value === null) return null;
  const normalized = String(value).trim();
  return normalized === "" || normalized === "-" ? null : normalized;
};

const parseDate = (value: unknown): Date | null => {
  const raw = clean(value);
  if (!raw) return null;
  const withTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : `${raw}Z`;
  const date = new Date(withTimezone);
  return Number.isNaN(date.getTime()) ? null : date;
};

const parseNumber = (value: string | null): number | null => {
  if (!value) return null;
  const normalized = value.replace(/[^0-9+-.]/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
};

function surpriseLabel(actual: string | null, forecast: string | null): string | null {
  const actualNumber = parseNumber(actual);
  const forecastNumber = parseNumber(forecast);
  if (actualNumber === null || forecastNumber === null) return null;
  const delta = actualNumber - forecastNumber;
  if (Math.abs(delta) < 0.000001) return "In line with forecast";
  return `${delta > 0 ? "+" : ""}${delta.toFixed(2)} vs forecast`;
}

export function normalizeCalendarRecord(record: TradingEconomicsCalendarRecord, retrievedAt = new Date()): NormalizedCalendarEvent | null {
  const calendarId = clean(record.CalendarId);
  const country = clean(record.Country);
  const event = clean(record.Event);
  const eventDate = parseDate(record.Date);
  if (!calendarId || !country || !event || !eventDate) return null;

  const countryKey = country.toLowerCase();
  const region = REGION_BY_COUNTRY[countryKey] ?? country;
  const actual = clean(record.Actual);
  const previous = clean(record.Previous);
  const revised = clean(record.Revised);
  const providerLastUpdate = parseDate(record.LastUpdate);

  return {
    calendarId,
    country,
    region,
    category: clean(record.Category) ?? "Other",
    event,
    reference: clean(record.Reference),
    referenceDate: parseDate(record.ReferenceDate),
    eventDate,
    source: clean(record.Source),
    sourceUrl: clean(record.SourceURL),
    actual,
    previous,
    forecast: clean(record.Forecast),
    teForecast: clean(record.TEForecast),
    providerUrl: clean(record.URL),
    dateSpan: clean(record.DateSpan),
    importance: record.Importance === undefined || record.Importance === null ? null : Number(record.Importance),
    providerLastUpdate,
    revised,
    currency: clean(record.Currency),
    unit: clean(record.Unit),
    ticker: clean(record.Ticker),
    symbol: clean(record.Symbol),
    reconciliationStatus: revised ? "revised" : actual ? "live-preliminary" : "unavailable",
    surpriseLabel: surpriseLabel(actual, clean(record.Forecast) ?? clean(record.TEForecast)),
    retrievedAt,
  };
}

export function calendarDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function fetchTradingEconomicsCalendar(options: {
  startDate: Date;
  endDate: Date;
  countries?: readonly string[];
  apiKey?: string;
  fetchImpl?: typeof fetch;
}): Promise<TradingEconomicsCalendarRecord[]> {
  const apiKey = options.apiKey ?? ENV.tradingEconomicsApiKey;
  if (!apiKey) {
    throw new Error("Trading Economics API key is not configured. Set TRADING_ECONOMICS_API_KEY on the server.");
  }

  const countries = options.countries?.length ? options.countries : CALENDAR_COUNTRIES;
  const countryPath = countries.map((country) => country.trim()).filter(Boolean).join(",") || "All";
  const url = `${TRADING_ECONOMICS_BASE}/calendar/country/${encodeURIComponent(countryPath)}/${calendarDateString(options.startDate)}/${calendarDateString(options.endDate)}?c=${encodeURIComponent(apiKey)}&f=json`;
  const response = await (options.fetchImpl ?? fetch)(url, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Trading Economics calendar request failed (${response.status}): ${body.slice(0, 240)}`);
  }
  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) throw new Error("Trading Economics calendar returned a non-array response.");
  return payload as TradingEconomicsCalendarRecord[];
}
