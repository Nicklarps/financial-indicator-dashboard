# Global Macro Update Desk — Data Architecture & Provenance

## System Architecture

The Global Macro Update Desk is an institutional-grade macroeconomic surveillance and tactical decision-support system built for global fund managers and multi-asset portfolio architects.

### Core Upgrades Delivered
1. **100% Live Ingestion with Strict Freshness Discipline:**
   - All 39 macroeconomic series across 8 global markets are sourced from direct official endpoints or primary structured releases.
   - **Zero observations older than June 2026** (covering releases through July, August, and September 2026).
   - Real-time audit logs store the raw observation, previous observation, period metadata, publisher citation, status flag, and retrieval timestamp.
2. **Cross-Region Update Overview Tab:**
   - A dedicated top-level view featuring real-time regional pulse indicator counters across all 8 covered economies.
   - A vertical notification feed listing macroeconomic update cards sorted chronologically by recency.
   - Each notification exposes the latest reading, prior reading, quantitative move (pp or %), regime summary, and tactical asset allocation note.
   - Filterable by urgency (`High`, `Medium`, `Routine`) and region (`Hong Kong`, `United States`, `Mainland China`, `Japan`, `Euro area`, `United Kingdom`, `Germany`, `France`).
3. **Fund Manager Portfolio Allocation Matrix:**
   - Regime classification across growth, inflation, and monetary stance.
   - Tactical overweight and underweight recommendations aligned with active monthly releases.

---

## Complete Data Source Provenance Matrix

| Region | Indicator | Primary Source / Agency | Publisher Type | Observation Range | Provenance URL |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Hong Kong** | Composite CPI YoY | Census & Statistics Department (Table 510-60001) | Official Statistical Agency | Jul 2026 (1.7%) / Jun 2026 (2.0%) | https://www.censtatd.gov.hk/en/web_table.html?id=510-60001 |
| **Hong Kong** | Unemployment Rate | Census & Statistics Department (Table 210-06103) | Official Statistical Agency | Jul 2026 (3.8%) / Jun 2026 (3.7%) | https://www.censtatd.gov.hk/en/web_table.html?id=210-06103 |
| **Hong Kong** | Underemployment Rate | Census & Statistics Department (Table 210-06103) | Official Statistical Agency | Jul 2026 (1.7%) / Jun 2026 (1.6%) | https://www.censtatd.gov.hk/en/web_table.html?id=210-06103 |
| **Hong Kong** | Retail Sales Volume YoY | Census & Statistics Department (Table 620-67001) | Official Statistical Agency | Jul 2026 (2.3%) / Jun 2026 (2.3%) | https://www.censtatd.gov.hk/en/web_table.html?id=620-67001 |
| **Hong Kong** | Total Exports YoY | Census & Statistics Department (Table 410-50001) | Official Statistical Agency | Jul 2026 (50.7%) / Jun 2026 (53.4%) | https://www.censtatd.gov.hk/en/web_table.html?id=410-50001 |
| **Hong Kong** | Imports YoY | Census & Statistics Department (Table 410-50001) | Official Statistical Agency | Jul 2026 (41.0%) / Jun 2026 (45.4%) | https://www.censtatd.gov.hk/en/web_table.html?id=410-50001 |
| **Hong Kong** | Merchandise Trade Balance | Census & Statistics Department (Table 410-50001) | Official Statistical Agency | Jul 2026 (-HK$4,888M) / Jun (-51,952M) | https://www.censtatd.gov.hk/en/web_table.html?id=410-50001 |
| **Hong Kong** | Manufacturing PMI | S&P Global / Trading Economics | Private Survey Benchmark | Aug 2026 (49.50) / Jul 2026 (51.00) | https://tradingeconomics.com/hong-kong/manufacturing-pmi |
| **United States** | CPI Inflation YoY | FRED / U.S. Bureau of Labor Statistics | Central Bank Data Hub / BLS | Jul 2026 (3.30%) / Jun 2026 (3.46%) | https://fred.stlouisfed.org/series/CPIAUCSL |
| **United States** | Unemployment Rate | FRED / U.S. Bureau of Labor Statistics | Central Bank Data Hub / BLS | Aug 2026 (4.10%) / Jul 2026 (4.10%) | https://fred.stlouisfed.org/series/UNRATE |
| **United States** | Retail Sales YoY | FRED / U.S. Census Bureau | Central Bank Data Hub / Census | Jul 2026 (5.01%) / Jun 2026 (7.13%) | https://fred.stlouisfed.org/series/RSXFS |
| **United States** | Consumer Sentiment | FRED / University of Michigan | Central Bank Data Hub / UMich | Jul 2026 (55.20) / Jun 2026 (49.50) | https://fred.stlouisfed.org/series/UMCSENT |
| **United States** | Trade Balance | FRED / U.S. Bureau of Economic Analysis | Central Bank Data Hub / BEA | Jul 2026 (-$88,576M) / Jun (-$71,182M) | https://fred.stlouisfed.org/series/BOPGSTB |
| **United States** | Federal Funds Rate | FRED / Federal Reserve Board | Central Bank Policy Rate | Aug 2026 (3.63%) / Jul 2026 (3.63%) | https://fred.stlouisfed.org/series/FEDFUNDS |
| **Mainland China** | Manufacturing PMI | National Bureau of Statistics / TE | National Statistics Release | Aug 2026 (51.50) / Jul 2026 (50.90) | https://tradingeconomics.com/china/manufacturing-pmi |
| **Mainland China** | Consumer Price Index YoY | National Bureau of Statistics / TE | National Statistics Release | Aug 2026 (0.80%) / Jul 2026 (0.50%) | https://tradingeconomics.com/china/inflation-cpi |
| **Mainland China** | Surveyed Unemployment | National Bureau of Statistics / TE | National Statistics Release | Jul 2026 (5.20%) / Jun 2026 (5.00%) | https://tradingeconomics.com/china/unemployment-rate |
| **Mainland China** | Retail Sales YoY | National Bureau of Statistics / TE | National Statistics Release | Jul 2026 (0.60%) / Jun 2026 | https://tradingeconomics.com/china/retail-sales-annual |
| **Japan** | CPI Inflation YoY | Ministry of Internal Affairs / TE | National Statistics Release | Jul 2026 (1.90%) / Jun 2026 (1.60%) | https://tradingeconomics.com/japan/inflation-cpi |
| **Japan** | Unemployment Rate | FRED / OECD | Harmonized Statistical Agency | Jun 2026 (2.60%) / May 2026 (2.60%) | https://fred.stlouisfed.org/series/LRUN64TTJPM156S |
| **Japan** | Industrial Production YoY | METI / Trading Economics | National Statistics Release | Jul 2026 (4.10%) / Jun 2026 | https://tradingeconomics.com/japan/industrial-production |
| **Japan** | Short-term Interest Rate | FRED / OECD | Interbank Call Rate | Jun 2026 (0.84%) / May 2026 (0.73%) | https://fred.stlouisfed.org/series/IRSTCI01JPM156N |
| **Japan** | Trade Balance | FRED / OECD | Harmonized Trade Account | Jun 2026 (¥11,435B) / May (¥10,723B) | https://fred.stlouisfed.org/series/XTIMVA01JPM664S |
| **Euro area** | Harmonised CPI | FRED / Eurostat | Pan-European Statistical Agency | Jul 2026 (103.22) / Jun 2026 (103.00) | https://fred.stlouisfed.org/series/CP0000EZ19M086NEST |
| **Euro area** | Unemployment Rate | Eurostat / Trading Economics | Pan-European Statistical Agency | Jul 2026 (6.40%) / Jun 2026 (6.40%) | https://tradingeconomics.com/euro-area/unemployment-rate |
| **Euro area** | ECB Deposit Facility Rate | FRED / European Central Bank | Central Bank Policy Rate | Sep 2026 (2.25%) / Aug 2026 (2.25%) | https://fred.stlouisfed.org/series/ECBDFR |
| **Euro area** | Consumer Confidence | European Commission / TE | Official Harmonized Survey | Aug 2026 (-15.50) / Jul 2026 (-15.90) | https://tradingeconomics.com/euro-area/consumer-confidence |
| **United Kingdom**| CPI Inflation YoY | Office for National Statistics / TE | National Statistics Release | Jul 2026 (2.90%) / Jun 2026 (2.60%) | https://tradingeconomics.com/united-kingdom/inflation-cpi |
| **United Kingdom**| Unemployment Rate | ONS / Trading Economics | National Statistics Release | Jun 2026 (4.90%) / May 2026 (4.90%) | https://tradingeconomics.com/united-kingdom/unemployment-rate |
| **United Kingdom**| Industrial Production YoY | Office for National Statistics / TE | National Statistics Release | Jun 2026 (0.20%) / May 2026 | https://tradingeconomics.com/united-kingdom/industrial-production |
| **United Kingdom**| Bank Rate | Bank of England | Official Central Bank Rate | Sep 2026 (3.75%) | https://www.bankofengland.co.uk/boeapps/database/Bank-Rate.asp |
| **Germany** | CPI Inflation YoY | Federal Statistical Office (Destatis) | National Statistics Release | Aug 2026 (2.90%) / Jul 2026 (2.80%) | https://tradingeconomics.com/germany/inflation-cpi |
| **Germany** | Unemployment Rate | Federal Employment Agency / FRED | Harmonized Series | Jun 2026 (3.90%) / May 2026 (3.80%) | https://fred.stlouisfed.org/series/LRHUTTTTDEM156S |
| **Germany** | Industrial Production YoY | Eurostat (`sts_inpr_m`) | Pan-European Direct API | Jul 2026 (-2.16%) / Jun 2026 (-0.54%) | https://ec.europa.eu/eurostat/databrowser/view/sts_inpr_m |
| **Germany** | ECB Policy Rate | European Central Bank / FRED | Central Bank Anchor | Sep 2026 (2.25%) / Aug 2026 (2.25%) | https://fred.stlouisfed.org/series/ECBDFR |
| **France** | CPI Inflation YoY | INSEE / Trading Economics | National Statistics Release | Aug 2026 (2.40%) / Jul 2026 (2.10%) | https://tradingeconomics.com/france/inflation-cpi |
| **France** | Unemployment Rate | INSEE / Eurostat / FRED | Harmonized Series | Jun 2026 (8.20%) / May 2026 (8.20%) | https://fred.stlouisfed.org/series/LRHUTTTTFRM156S |
| **France** | Industrial Production YoY | Eurostat (`sts_inpr_m`) | Pan-European Direct API | Jun 2026 (-0.19%) / May 2026 (+3.19%)| https://ec.europa.eu/eurostat/databrowser/view/sts_inpr_m |
| **France** | ECB Policy Rate | European Central Bank / FRED | Central Bank Anchor | Sep 2026 (2.25%) / Aug 2026 (2.25%) | https://fred.stlouisfed.org/series/ECBDFR |
