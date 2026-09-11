# Source audit notes — industrial production fixes

## United Kingdom

The Trading Economics page identifies the series as monthly, seasonally adjusted industrial production measured at constant prices, and its current visible release description says that June 2026 production decreased 0.20% year-on-year. The page also exposes the Trading Economics indicator page used for the dashboard: https://tradingeconomics.com/united-kingdom/industrial-production.

The dashboard now uses the official ONS Index of Production CSV for the UK historical series and calculates year-on-year changes from the seasonally adjusted total production index (ONS CDID `K222`). The ONS dataset page is https://www.ons.gov.uk/economy/economicoutputandproductivity/output/datasets/indexofproduction and the current CSV is https://www.ons.gov.uk/file?uri=/economy/economicoutputandproductivity/output/datasets/indexofproduction/current/diop.csv. Trading Economics remains the visible market-facing source and is retained as a fallback when the ONS file is unavailable.

The parser now applies the sign expressed by Trading Economics verbs such as “increased” and “decreased” instead of treating the numeric token as authoritative when the page omits an explicit sign.

## Germany and France

Eurostat’s `sts_inpr_m` API describes the queried series as `Production in industry — monthly data`, production volume, seasonally and calendar adjusted (`s_adj=SCA`), unit `I21` (`Index, 2021=100`), and geography-specific observations. The API endpoint used by the dashboard is https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/sts_inpr_m.

The parser now requests history from January 2024 so every 2026 month has a twelve-month comparator. It calculates YoY consistently from the `I21` index and never emits a raw index level into the YoY indicator. Germany and France continue to use the Eurostat Data Browser source link: https://ec.europa.eu/eurostat/databrowser/view/sts_inpr_m/default/table?lang=en.

## API constraint

The configured session does not contain `TRADING_ECONOMICS_API_KEY`; the documented Trading Economics historical endpoint therefore cannot be used in this session. The implementation uses the official ONS file for UK history and the official Eurostat API for Germany and France instead of relying on an undocumented endpoint.
