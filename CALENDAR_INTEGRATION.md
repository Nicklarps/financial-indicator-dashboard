# Trading Economics Calendar Integration

## Operating model

The dashboard now treats Trading Economics as a **release-speed feed**, not as the only historical source. Trading Economics events are normalized into `economicCalendarEvents`, while the existing official-source adapters continue to support the macro indicator history. The UI reads the normalized database layer rather than calling a provider directly from the browser.

This separation protects the API key, makes provider failures visible, and prevents a webpage or frontend bundle from being mistaken for a continuously updating data source.

## API contract used

The server adapter follows the documented date-range endpoint:

```text
GET https://api.tradingeconomics.com/calendar/country/{country}/{start_date}/{end_date}?c={api_key}&f=json
```

The adapter requests the configured country set for Mainland China, United Kingdom, United States, Japan, Euro area, Germany, and France. It stores provider fields including `CalendarId`, `Date`, `Country`, `Category`, `Event`, `Reference`, `ReferenceDate`, `Actual`, `Previous`, `Forecast`, `TEForecast`, `Source`, `SourceURL`, `LastUpdate`, `Revised`, `Currency`, `Unit`, `Ticker`, and `Symbol`.

The `CalendarId` is the idempotency key. Repeated refreshes update the same event instead of duplicating it.

## Server configuration

Set the following server-only secret before pressing **Sync Calendar**:

```text
TRADING_ECONOMICS_API_KEY=<your Trading Economics API key>
```

The key is never sent to the browser as a frontend environment variable. The dashboard shows `SERVER KEY REQUIRED` and keeps the sync button disabled until the server can confirm configuration.

## Refresh behavior

The refresh endpoint uses a short operational window by default:

- Start: two days before the current UTC date
- End: twenty-one days after the current UTC date
- Countries: the seven non-Hong-Kong regions listed above

This captures recently released values, revisions, and near-term scheduled releases without requesting an unnecessarily large calendar payload. The request can also accept explicit ISO-8601 dates and a country list through the typed tRPC procedure.

The API is not a continuous stream by itself. The implementation currently supports manual sync and a client-side one-minute cache refresh while the calendar tab is open. A production deployment should add a server-side scheduled job at a cadence appropriate to the API plan, with more frequent refreshes around CPI, employment, PMI, GDP, and central-bank releases.

## Reconciliation policy

The event table preserves Trading Economics’ provider fields and marks new release records as `live-preliminary` by default. Records with a non-empty `Revised` field are marked `revised`.

The existing official adapters remain the preferred source for analytical history. A future reconciliation worker should match on:

```text
region + normalized event/indicator + referenceDate
```

It should then compare Trading Economics `Actual` with the official observation using an indicator-specific tolerance and set one of:

| Status | Interpretation |
|---|---|
| `verified` | Provider and official value agree within tolerance |
| `live-preliminary` | Trading Economics has a release that the official series has not yet incorporated |
| `revised` | The provider reports a changed earlier value |
| `source-mismatch` | Values differ materially or definitions do not match |
| `stale` | No update within the expected release window |
| `unavailable` | Provider returned no valid event or failed |

The dashboard must not silently replace an official historical value with a calendar value. It should retain both the initially published value and the latest revised value when decision-history analysis is required.

## Implementation files

| Area | File |
|---|---|
| Database schema | `drizzle/schema.ts` |
| Provider adapter | `server/tradingEconomics.ts` |
| Refresh orchestration | `server/calendar.ts` |
| Database queries | `server/db.ts` |
| Typed routes | `server/routers.ts` |
| Calendar UI | `client/src/pages/Home.tsx` |
| Adapter tests | `server/tradingEconomics.test.ts` |

## Operational next steps

1. Add `TRADING_ECONOMICS_API_KEY` as a server secret.
2. Run an initial manual sync and compare sample events against the original official publication links.
3. Add a scheduled server refresh and a backoff policy for `429`, `5xx`, timeout, and malformed-response failures.
4. Implement the official-source reconciliation worker and event-to-indicator mapping before using calendar surprises in automated portfolio signals.
