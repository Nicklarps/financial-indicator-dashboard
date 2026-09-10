import { describe, expect, it } from "vitest";
import {
  calendarDateString,
  fetchTradingEconomicsCalendar,
  normalizeCalendarRecord,
} from "./tradingEconomics";

describe("Trading Economics calendar adapter", () => {
  it("normalizes provider fields while preserving revisions and forecast surprise", () => {
    const result = normalizeCalendarRecord({
      CalendarId: 318980,
      Date: "2026-09-10T08:30:00",
      Country: "United Kingdom",
      Category: "Inflation Rate",
      Event: "CPI YoY",
      Reference: "Jul",
      ReferenceDate: "2026-07-31T00:00:00",
      Source: "Office for National Statistics",
      SourceURL: "https://www.ons.gov.uk/",
      Actual: "2.9%",
      Previous: "2.6%",
      Forecast: "2.7%",
      LastUpdate: "2026-09-10T08:31:00",
      Revised: "2.5%",
      Unit: "%",
      Importance: 3,
    }, new Date("2026-09-10T09:00:00Z"));

    expect(result).not.toBeNull();
    expect(result?.calendarId).toBe("318980");
    expect(result?.region).toBe("United Kingdom");
    expect(result?.referenceDate?.toISOString()).toBe("2026-07-31T00:00:00.000Z");
    expect(result?.reconciliationStatus).toBe("revised");
    expect(result?.surpriseLabel).toBe("+0.20 vs forecast");
    expect(result?.retrievedAt.toISOString()).toBe("2026-09-10T09:00:00.000Z");
  });

  it("rejects records that cannot be safely keyed or dated", () => {
    expect(normalizeCalendarRecord({ CalendarId: 1, Country: "Japan", Event: "CPI" })).toBeNull();
    expect(normalizeCalendarRecord({ Date: "2026-09-10T00:00:00", Country: "Japan", Event: "CPI" })).toBeNull();
  });

  it("builds the documented country/date endpoint and parses JSON arrays", async () => {
    const urls: string[] = [];
    const result = await fetchTradingEconomicsCalendar({
      apiKey: "server-test-key",
      startDate: new Date("2026-09-01T00:00:00Z"),
      endDate: new Date("2026-09-13T00:00:00Z"),
      countries: ["china", "united kingdom"],
      fetchImpl: async (input) => {
        urls.push(String(input));
        return new Response(JSON.stringify([{ CalendarId: 1, Country: "China" }]), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    });

    expect(result).toHaveLength(1);
    expect(urls[0]).toContain("/calendar/country/china%2Cunited%20kingdom/2026-09-01/2026-09-13");
    expect(urls[0]).toContain("c=server-test-key");
    expect(urls[0]).toContain("f=json");
  });

  it("formats dates as the API expects", () => {
    expect(calendarDateString(new Date("2026-09-10T21:00:00Z"))).toBe("2026-09-10");
  });
});
