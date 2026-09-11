import * as db from "./db";
import { compareValues, formatPeriodDisplay, isJune2026OrLater } from "./comparisons";

export type Observation = {
  period: string;
  releasePeriod?: string;
  value: string;
  previousValue?: string;
  sourceUrl: string;
  status: "live" | "fallback" | "unavailable";
  note: string;
};

export type Definition = {
  key: string;
  label: string;
  geography: string;
  category: string;
  unit: string;
  frequency: string;
  interpretation: string;
  sourceName: string;
  sourceUrl: string;
  providerUrl: string;
  sortOrder: number;
};

const FRED_BASE = "https://fred.stlouisfed.org/graph/fredgraph.csv?id=";
const FRED_PAGE = "https://fred.stlouisfed.org/series/";
const PMI_SOURCE = "https://tradingeconomics.com/hong-kong/manufacturing-pmi";
const EUROSTAT_INDUSTRIAL_API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/sts_inpr_m";
const ONS_IOP_CSV = "https://www.ons.gov.uk/file?uri=/economy/economicoutputandproductivity/output/datasets/indexofproduction/current/diop.csv";
const ONS_IOP_DATASET = "https://www.ons.gov.uk/economy/economicoutputandproductivity/output/datasets/indexofproduction";

const csdTableCache = new Map<string, Promise<any>>();
const fredCache = new Map<string, Promise<Observation[]>>();
const onsCache = new Map<string, Promise<Observation[]>>();

export const REGIONS = [
  "Hong Kong",
  "United States",
  "Mainland China",
  "Japan",
  "Euro area",
  "United Kingdom",
  "Germany",
  "France",
] as const;

export type Geography = (typeof REGIONS)[number];

const source = (sourceName: string, sourceUrl: string, providerUrl = sourceUrl) => ({
  sourceName,
  sourceUrl,
  providerUrl,
});

export const MACRO_DEFINITIONS: Definition[] = [
  // --- Hong Kong ---
  {
    key: "hk_cpi_yoy",
    label: "Composite CPI",
    geography: "Hong Kong",
    category: "Inflation",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "Tracks headline consumer price pressure across Hong Kong households.",
    ...source("Census and Statistics Department (Table 510-60001)", "https://www.censtatd.gov.hk/en/web_table.html?id=510-60001", "https://www.censtatd.gov.hk/api/get.php?id=510-60001&lang=en&full_series=1"),
    sortOrder: 1,
  },
  {
    key: "hk_unemployment",
    label: "Unemployment Rate",
    geography: "Hong Kong",
    category: "Labour",
    unit: "%",
    frequency: "monthly (3-month moving average)",
    interpretation: "Primary indicator of domestic labour tightness and household income security.",
    ...source("Census and Statistics Department (Table 210-06103)", "https://www.censtatd.gov.hk/en/web_table.html?id=210-06103", "https://www.censtatd.gov.hk/api/get.php?id=210-06103&lang=en&full_series=1"),
    sortOrder: 2,
  },
  {
    key: "hk_underemployment",
    label: "Underemployment Rate",
    geography: "Hong Kong",
    category: "Labour",
    unit: "%",
    frequency: "monthly (3-month moving average)",
    interpretation: "Measures involuntary part-time work and hidden slack across service sectors.",
    ...source("Census and Statistics Department (Table 210-06103)", "https://www.censtatd.gov.hk/en/web_table.html?id=210-06103", "https://www.censtatd.gov.hk/api/get.php?id=210-06103&lang=en&full_series=1"),
    sortOrder: 3,
  },
  {
    key: "hk_retail_volume_yoy",
    label: "Retail Sales Volume",
    geography: "Hong Kong",
    category: "Consumption",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "Volume growth filters out price inflation to reveal true consumer and tourist purchasing volumes.",
    ...source("Census and Statistics Department (Table 620-67001)", "https://www.censtatd.gov.hk/en/web_table.html?id=620-67001", "https://www.censtatd.gov.hk/api/get.php?id=620-67001&lang=en&full_series=1"),
    sortOrder: 4,
  },
  {
    key: "hk_exports_yoy",
    label: "Total Exports",
    geography: "Hong Kong",
    category: "Trade",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "Reflects re-export flows, regional supply chains, and external demand.",
    ...source("Census and Statistics Department (Table 410-50001)", "https://www.censtatd.gov.hk/en/web_table.html?id=410-50001", "https://www.censtatd.gov.hk/api/get.php?id=410-50001&lang=en&full_series=1"),
    sortOrder: 5,
  },
  {
    key: "hk_imports_yoy",
    label: "Imports",
    geography: "Hong Kong",
    category: "Trade",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "Captures domestic absorption and intermediate goods transit destined for Mainland factories.",
    ...source("Census and Statistics Department (Table 410-50001)", "https://www.censtatd.gov.hk/en/web_table.html?id=410-50001", "https://www.censtatd.gov.hk/api/get.php?id=410-50001&lang=en&full_series=1"),
    sortOrder: 6,
  },
  {
    key: "hk_trade_balance",
    label: "Merchandise Trade Balance",
    geography: "Hong Kong",
    category: "Trade",
    unit: "HK$ million",
    frequency: "monthly",
    interpretation: "Structural net merchandise gap, routinely balanced by invisible services trade surplus.",
    ...source("Census and Statistics Department (Table 410-50001)", "https://www.censtatd.gov.hk/en/web_table.html?id=410-50001", "https://www.censtatd.gov.hk/api/get.php?id=410-50001&lang=en&full_series=1"),
    sortOrder: 7,
  },
  {
    key: "hk_pmi",
    label: "Hong Kong PMI",
    geography: "Hong Kong",
    category: "Activity",
    unit: "index (50 = neutral)",
    frequency: "monthly",
    interpretation: "S&P Global private-sector sentiment index covering output, new orders, and employment.",
    ...source("S&P Global / Trading Economics", PMI_SOURCE, "https://www.pmi.spglobal.com/"),
    sortOrder: 8,
  },

  // --- United States ---
  {
    key: "us_cpi_yoy",
    label: "CPI Inflation",
    geography: "United States",
    category: "Inflation",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "Headline consumer inflation is the core driver of Federal Reserve rate expectations and asset valuations.",
    ...source("FRED / U.S. Bureau of Labor Statistics", `${FRED_PAGE}CPIAUCSL`),
    sortOrder: 1,
  },
  {
    key: "us_unemployment",
    label: "Unemployment Rate",
    geography: "United States",
    category: "Labour",
    unit: "%",
    frequency: "monthly",
    interpretation: "A cooling labour market reduces wage pressure but can signal aggregate demand softness.",
    ...source("FRED / U.S. Bureau of Labor Statistics", `${FRED_PAGE}UNRATE`),
    sortOrder: 2,
  },
  {
    key: "us_retail_sales_yoy",
    label: "Retail Sales",
    geography: "United States",
    category: "Consumption",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "High-frequency barometer of consumer spending, driving ~70% of US GDP.",
    ...source("FRED / U.S. Census Bureau", `${FRED_PAGE}RSXFS`),
    sortOrder: 3,
  },
  {
    key: "us_consumer_sentiment",
    label: "Consumer Sentiment",
    geography: "United States",
    category: "Sentiment",
    unit: "index",
    frequency: "monthly",
    interpretation: "University of Michigan survey gauges household confidence regarding current finances and expectations.",
    ...source("FRED / University of Michigan", `${FRED_PAGE}UMCSENT`),
    sortOrder: 4,
  },
  {
    key: "us_trade_balance",
    label: "Trade Balance",
    geography: "United States",
    category: "Trade",
    unit: "USD million",
    frequency: "monthly",
    interpretation: "Net goods and services trade balance, indicating cross-border dollar flows.",
    ...source("FRED / U.S. Bureau of Economic Analysis", `${FRED_PAGE}BOPGSTB`),
    sortOrder: 5,
  },
  {
    key: "us_fed_funds",
    label: "Federal Funds Rate",
    geography: "United States",
    category: "Monetary",
    unit: "%",
    frequency: "monthly",
    interpretation: "Benchmark policy rate governing global liquidity and short-term capital cost.",
    ...source("FRED / Federal Reserve Board", `${FRED_PAGE}FEDFUNDS`),
    sortOrder: 6,
  },

  // --- Mainland China ---
  {
    key: "cn_pmi",
    label: "Manufacturing PMI",
    geography: "Mainland China",
    category: "Activity",
    unit: "index (50 = neutral)",
    frequency: "monthly",
    interpretation: "Official NBS manufacturing barometer reflecting factory orders, production, and exports.",
    ...source("National Bureau of Statistics / Trading Economics", "https://tradingeconomics.com/china/manufacturing-pmi"),
    sortOrder: 1,
  },
  {
    key: "cn_cpi",
    label: "Consumer Price Index",
    geography: "Mainland China",
    category: "Inflation",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "Gauges domestic reflation pace, food cycle trends, and consumer purchasing power.",
    ...source("National Bureau of Statistics / Trading Economics", "https://tradingeconomics.com/china/inflation-cpi"),
    sortOrder: 2,
  },
  {
    key: "cn_unemployment",
    label: "Urban Surveyed Unemployment",
    geography: "Mainland China",
    category: "Labour",
    unit: "%",
    frequency: "monthly",
    interpretation: "Headline metric for urban employment stability and service sector labor absorption.",
    ...source("National Bureau of Statistics / Trading Economics", "https://tradingeconomics.com/china/unemployment-rate"),
    sortOrder: 3,
  },
  {
    key: "cn_retail_sales",
    label: "Retail Sales of Consumer Goods",
    geography: "Mainland China",
    category: "Consumption",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "Measures consumer demand momentum across auto, dining, home goods, and electronics.",
    ...source("National Bureau of Statistics / Trading Economics", "https://tradingeconomics.com/china/retail-sales-annual"),
    sortOrder: 4,
  },

  // --- Japan ---
  {
    key: "jp_cpi_yoy",
    label: "CPI Inflation",
    geography: "Japan",
    category: "Inflation",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "Key determinant for Bank of Japan policy normalization and interest rate lift-off.",
    ...source("Ministry of Internal Affairs / Trading Economics", "https://tradingeconomics.com/japan/inflation-cpi"),
    sortOrder: 1,
  },
  {
    key: "jp_unemployment",
    label: "Unemployment Rate",
    geography: "Japan",
    category: "Labour",
    unit: "%",
    frequency: "monthly",
    interpretation: "Tracks structural labor scarcity and springtime shunto wage transmission.",
    ...source("FRED / OECD", `${FRED_PAGE}LRUN64TTJPM156S`),
    sortOrder: 2,
  },
  {
    key: "jp_industrial_production_yoy",
    label: "Industrial Production",
    geography: "Japan",
    category: "Production",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "Barometer of electronics, machinery, and automotive factory output.",
    ...source("METI / Trading Economics", "https://tradingeconomics.com/japan/industrial-production"),
    sortOrder: 3,
  },
  {
    key: "jp_money_market_rate",
    label: "Short-term Interest Rate",
    geography: "Japan",
    category: "Monetary",
    unit: "%",
    frequency: "monthly",
    interpretation: "Call money rate indicator for yen funding liquidity and carry-trade pricing.",
    ...source("FRED / OECD", `${FRED_PAGE}IRSTCI01JPM156N`),
    sortOrder: 4,
  },
  {
    key: "jp_trade_balance",
    label: "Trade Balance",
    geography: "Japan",
    category: "Trade",
    unit: "JPY billion",
    frequency: "monthly",
    interpretation: "Net goods export surplus/deficit reflecting energy import costs and automotive exports.",
    ...source("FRED / OECD", `${FRED_PAGE}XTIMVA01JPM664S`),
    sortOrder: 5,
  },

  // --- Euro area ---
  {
    key: "ea_hicp_yoy",
    label: "Harmonised CPI",
    geography: "Euro area",
    category: "Inflation",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "ECB target inflation gauge across 20 Eurozone member states.",
    ...source("FRED / Eurostat", `${FRED_PAGE}CP0000EZ19M086NEST`),
    sortOrder: 1,
  },
  {
    key: "ea_unemployment",
    label: "Unemployment Rate",
    geography: "Euro area",
    category: "Labour",
    unit: "%",
    frequency: "monthly",
    interpretation: "Standardized measure of aggregate Eurozone labor tightness.",
    ...source("Eurostat / Trading Economics", "https://tradingeconomics.com/euro-area/unemployment-rate"),
    sortOrder: 2,
  },
  {
    key: "ea_policy_rate",
    label: "ECB Deposit Facility Rate",
    geography: "Euro area",
    category: "Monetary",
    unit: "%",
    frequency: "monthly/daily",
    interpretation: "Governs the return on commercial banks' overnight deposits with the Eurosystem.",
    ...source("FRED / ECB", `${FRED_PAGE}ECBDFR`),
    sortOrder: 3,
  },
  {
    key: "ea_consumer_confidence",
    label: "Consumer Confidence",
    geography: "Euro area",
    category: "Sentiment",
    unit: "points",
    frequency: "monthly",
    interpretation: "European Commission business and consumer survey indicator.",
    ...source("European Commission / Trading Economics", "https://tradingeconomics.com/euro-area/consumer-confidence"),
    sortOrder: 4,
  },

  // --- United Kingdom ---
  {
    key: "uk_cpi_yoy",
    label: "CPI Inflation",
    geography: "United Kingdom",
    category: "Inflation",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "Office for National Statistics inflation measure dictating Bank of England MPC decisions.",
    ...source("ONS / Trading Economics", "https://tradingeconomics.com/united-kingdom/inflation-cpi"),
    sortOrder: 1,
  },
  {
    key: "uk_unemployment",
    label: "Unemployment Rate",
    geography: "United Kingdom",
    category: "Labour",
    unit: "%",
    frequency: "monthly (rolling 3-month)",
    interpretation: "Key gauge for UK labor availability and wage-growth inflation persistence.",
    ...source("FRED / ONS", `${FRED_PAGE}LRHUTTTTGBM156S`),
    sortOrder: 2,
  },
  {
    key: "uk_industrial_production_yoy",
    label: "Industrial Production",
    geography: "United Kingdom",
    category: "Production",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "Manufacturing, mining, and utility output trends.",
    ...source("ONS / Trading Economics", "https://tradingeconomics.com/united-kingdom/industrial-production", ONS_IOP_DATASET),
    sortOrder: 3,
  },
  {
    key: "uk_bank_rate",
    label: "Bank Rate",
    geography: "United Kingdom",
    category: "Monetary",
    unit: "%",
    frequency: "daily/monthly",
    interpretation: "Official borrowing rate set by Bank of England Monetary Policy Committee.",
    ...source("Bank of England", "https://www.bankofengland.co.uk/boeapps/database/Bank-Rate.asp"),
    sortOrder: 4,
  },

  // --- Germany ---
  {
    key: "de_cpi_yoy",
    label: "CPI Inflation",
    geography: "Germany",
    category: "Inflation",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "Destatis inflation measure for Europe's largest industrial economy.",
    ...source("Destatis / Trading Economics", "https://tradingeconomics.com/germany/inflation-cpi"),
    sortOrder: 1,
  },
  {
    key: "de_unemployment",
    label: "Unemployment Rate",
    geography: "Germany",
    category: "Labour",
    unit: "%",
    frequency: "monthly",
    interpretation: "Federal Employment Agency harmonized jobless rate.",
    ...source("Eurostat / FRED", `${FRED_PAGE}LRHUTTTTDEM156S`),
    sortOrder: 2,
  },
  {
    key: "de_industrial_production_yoy",
    label: "Industrial Production",
    geography: "Germany",
    category: "Production",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "Direct Eurostat sts_inpr_m series capturing heavy machinery, chemicals, and autos.",
    ...source("Eurostat", "https://ec.europa.eu/eurostat/databrowser/view/sts_inpr_m/default/table?lang=en"),
    sortOrder: 3,
  },
  {
    key: "de_policy_rate",
    label: "ECB Deposit Facility Rate",
    geography: "Germany",
    category: "Monetary",
    unit: "%",
    frequency: "monthly",
    interpretation: "Eurosystem monetary policy stance anchor for German sovereign yield curve.",
    ...source("FRED / ECB", `${FRED_PAGE}ECBDFR`),
    sortOrder: 4,
  },

  // --- France ---
  {
    key: "fr_cpi_yoy",
    label: "CPI Inflation",
    geography: "France",
    category: "Inflation",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "INSEE consumer price index for France's diversified services and nuclear energy economy.",
    ...source("INSEE / Trading Economics", "https://tradingeconomics.com/france/inflation-cpi"),
    sortOrder: 1,
  },
  {
    key: "fr_unemployment",
    label: "Unemployment Rate",
    geography: "France",
    category: "Labour",
    unit: "%",
    frequency: "monthly",
    interpretation: "INSEE/Eurostat harmonized unemployment measure.",
    ...source("Eurostat / FRED", `${FRED_PAGE}LRHUTTTTFRM156S`),
    sortOrder: 2,
  },
  {
    key: "fr_industrial_production_yoy",
    label: "Industrial Production",
    geography: "France",
    category: "Production",
    unit: "% year-on-year",
    frequency: "monthly",
    interpretation: "Direct Eurostat sts_inpr_m series capturing aerospace, pharmaceuticals, and manufacturing.",
    ...source("Eurostat", "https://ec.europa.eu/eurostat/databrowser/view/sts_inpr_m/default/table?lang=en"),
    sortOrder: 3,
  },
  {
    key: "fr_policy_rate",
    label: "ECB Deposit Facility Rate",
    geography: "France",
    category: "Monetary",
    unit: "%",
    frequency: "monthly",
    interpretation: "Eurosystem policy benchmark governing OAT bond spreads.",
    ...source("FRED / ECB", `${FRED_PAGE}ECBDFR`),
    sortOrder: 4,
  },
];

const FRED_CONFIGS: Record<string, { seriesId: string; transform?: "yoy" }> = {
  us_cpi_yoy: { seriesId: "CPIAUCSL", transform: "yoy" },
  us_unemployment: { seriesId: "UNRATE" },
  us_retail_sales_yoy: { seriesId: "RSXFS", transform: "yoy" },
  us_consumer_sentiment: { seriesId: "UMCSENT" },
  us_trade_balance: { seriesId: "BOPGSTB" },
  us_fed_funds: { seriesId: "FEDFUNDS" },
  jp_unemployment: { seriesId: "LRUN64TTJPM156S" },
  jp_money_market_rate: { seriesId: "IRSTCI01JPM156N" },
  jp_trade_balance: { seriesId: "XTIMVA01JPM664S" },
  ea_hicp_yoy: { seriesId: "CP0000EZ19M086NEST" },
  ea_policy_rate: { seriesId: "ECBDFR" },
  uk_unemployment: { seriesId: "LRHUTTTTGBM156S" },
  de_unemployment: { seriesId: "LRHUTTTTDEM156S" },
  de_policy_rate: { seriesId: "ECBDFR" },
  fr_unemployment: { seriesId: "LRHUTTTTFRM156S" },
  fr_policy_rate: { seriesId: "ECBDFR" },
};

const TE_URLS: Record<string, string> = {
  hk_pmi: "https://tradingeconomics.com/hong-kong/manufacturing-pmi",
  cn_pmi: "https://tradingeconomics.com/china/manufacturing-pmi",
  cn_cpi: "https://tradingeconomics.com/china/inflation-cpi",
  cn_unemployment: "https://tradingeconomics.com/china/unemployment-rate",
  cn_retail_sales: "https://tradingeconomics.com/china/retail-sales-annual",
  jp_cpi_yoy: "https://tradingeconomics.com/japan/inflation-cpi",
  jp_industrial_production_yoy: "https://tradingeconomics.com/japan/industrial-production",
  ea_unemployment: "https://tradingeconomics.com/euro-area/unemployment-rate",
  ea_consumer_confidence: "https://tradingeconomics.com/euro-area/consumer-confidence",
  uk_cpi_yoy: "https://tradingeconomics.com/united-kingdom/inflation-cpi",
  uk_unemployment: "https://tradingeconomics.com/united-kingdom/unemployment-rate",
  uk_industrial_production_yoy: "https://tradingeconomics.com/united-kingdom/industrial-production",
  de_cpi_yoy: "https://tradingeconomics.com/germany/inflation-cpi",
  fr_cpi_yoy: "https://tradingeconomics.com/france/inflation-cpi",
};

const MONTH_NAMES: Record<string, string> = {
  january: "01", feb: "02", february: "02", mar: "03", march: "03",
  apr: "04", april: "04", may: "05", jun: "06", june: "06",
  jul: "07", july: "07", aug: "08", august: "08", sep: "09", september: "09",
  oct: "10", october: "10", nov: "11", november: "11", dec: "12", december: "12"
};

function monthNameToNumber(m: string): string {
  return MONTH_NAMES[m.toLowerCase()] || "01";
}

function stripHtml(input: string): string {
  return input.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Fetch and parse Census and Statistics Department of Hong Kong
 */
async function fetchCsdTable(tableId: string): Promise<any[]> {
  const cached = csdTableCache.get(tableId);
  if (cached) return cached;
  const promise = (async () => {
    const url = `https://www.censtatd.gov.hk/api/get.php?id=${tableId}&lang=en&full_series=1`;
    const res = await fetch(url, {
      headers: { "user-agent": "MacroMonitor/3.0" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`CSD table ${tableId} returned ${res.status}`);
    const data = await res.json();
    return Array.isArray(data?.dataSet) ? data.dataSet : [];
  })();
  csdTableCache.set(tableId, promise);
  return promise;
}

async function fetchCsdSeries(
  tableId: string,
  matcher: (row: any) => boolean,
  label: string
): Promise<Observation[]> {
  const rows = await fetchCsdTable(tableId);
  const matched = rows.filter(matcher);
  if (!matched.length) throw new Error(`CSD ${tableId} returned no rows for ${label}`);

  const byPeriod = new Map<string, any>();
  for (const row of matched) {
    if (row.period && row.figure !== undefined && row.figure !== null && row.figure !== "") {
      byPeriod.set(String(row.period), row);
    }
  }

  const sortedPeriods = Array.from(byPeriod.keys()).sort();
  const recent = sortedPeriods.slice(-12);
  const observations: Observation[] = recent.map((p) => {
    const row = byPeriod.get(p)!;
    const formattedPeriod = `${p.slice(0, 4)}-${p.slice(4, 6)}`;
    return {
      period: formattedPeriod,
      releasePeriod: formattedPeriod,
      value: String(row.figure),
      sourceUrl: `https://www.censtatd.gov.hk/en/web_table.html?id=${tableId}`,
      status: "live",
      note: `Official CSD observation for ${formattedPeriod} (${label})`,
    };
  });

  return observations.reverse();
}

/**
 * Fetch and parse FRED CSV series
 */
async function fetchFredSeries(key: string): Promise<Observation[]> {
  const cfg = FRED_CONFIGS[key];
  if (!cfg) throw new Error(`No FRED config for key: ${key}`);

  const cached = fredCache.get(key);
  if (cached) return cached;

  const promise = (async () => {
    const url = `${FRED_BASE}${cfg.seriesId}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`FRED returned ${res.status} for ${cfg.seriesId}`);
    const csv = await res.text();
    const lines = csv.trim().split("\n");
    const rawPairs: Array<{ date: string; value: number }> = [];

    for (const line of lines) {
      if (!line || line.startsWith("DATE")) continue;
      const [d, v] = line.split(",");
      const num = parseFloat(v);
      if (d && !isNaN(num)) {
        rawPairs.push({ date: d.trim(), value: num });
      }
    }

    if (!rawPairs.length) throw new Error(`No observations in FRED CSV for ${cfg.seriesId}`);

    let obs: Observation[] = [];
    if (cfg.transform === "yoy") {
      const byDate = new Map(rawPairs.map((r) => [r.date, r.value]));
      const recent = rawPairs.slice(-24);
      for (const cur of recent) {
        const [y, m, d] = cur.date.split("-");
        const prevYear = `${parseInt(y, 10) - 1}-${m}-${d}`;
        const prevVal = byDate.get(prevYear);
        if (prevVal !== undefined && prevVal !== 0) {
          const yoy = ((cur.value - prevVal) / Math.abs(prevVal)) * 100;
          const ym = `${y}-${m}`;
          obs.push({
            period: ym,
            releasePeriod: ym,
            value: yoy.toFixed(2),
            sourceUrl: `${FRED_PAGE}${cfg.seriesId}`,
            status: "live",
            note: `FRED series ${cfg.seriesId} YoY calculated from ${cur.value} vs ${prevVal} (${prevYear})`,
          });
        }
      }
    } else {
      const recent = rawPairs.slice(-12);
      obs = recent.map((r) => {
        const ym = r.date.slice(0, 7);
        return {
          period: ym,
          releasePeriod: ym,
          value: r.value.toFixed(2),
          sourceUrl: `${FRED_PAGE}${cfg.seriesId}`,
          status: "live",
          note: `FRED series ${cfg.seriesId} level as of ${r.date}`,
        };
      });
    }

    return obs.reverse();
  })();

  fredCache.set(key, promise);
  return promise;
}

/**
 * Fetch and parse Trading Economics release descriptions
 */
async function fetchTradingEconomicsSeries(key: string): Promise<Observation[]> {
  const url = TE_URLS[key];
  if (!url) throw new Error(`No Trading Economics URL for ${key}`);

  const res = await fetch(url, {
    headers: {
      "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/128 Safari/537.36",
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Trading Economics HTTP ${res.status} on ${url}`);

  const html = await res.text();
  const metaDesc =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)/i)?.[1] ??
    html.match(/<meta[^>]+id=["']metaDesc["'][^>]+content=["']([^"']+)/i)?.[1] ??
    "";
  const bodyDesc = html.match(/id=["']description["'][^>]*>([\s\S]*?)<\/h2>/i)?.[1] ?? "";
  const fullText = `${metaDesc} ${stripHtml(bodyDesc)}`.trim();

  if (!fullText) throw new Error(`No content found on Trading Economics page for ${key}`);

  // Regex pattern matching "increased/decreased to X in Month of Year from Y in Month of Year"
  const pattern =
    /((?:increased|decreased|rose|fell|grew|declined|unchanged|advanced|dropped|edged up|edged down))?\s*(?:to\s+)?(-?[0-9]+(?:\.[0-9]+)?)\s*(?:percent|%|points|index points)?\s+in\s+([A-Za-z]+)(?:\s+of\s+([0-9]{4}))?\s+from\s+(-?[0-9]+(?:\.[0-9]+)?)\s*(?:percent|%|points|index points)?\s+in\s+([A-Za-z]+)(?:\s+of\s+([0-9]{4}))?/i;

  const match = fullText.match(pattern);
  if (!match) {
    const unchangedMatch = fullText.match(
      /(?:remained\s+unchanged|held\s+steady)\s+at\s+(-?[0-9]+(?:\.[0-9]+)?)\s*(?:percent|%|points)?\s+in\s+([A-Za-z]+)(?:\s+of\s+([0-9]{4}))?/i
    );
    if (unchangedMatch) {
      const val = unchangedMatch[1];
      const m = unchangedMatch[2];
      const y = unchangedMatch[3] || "2026";
      const period = `${y}-${monthNameToNumber(m)}`;
      return [
        {
          period,
          releasePeriod: period,
          value: val,
          previousValue: val,
          sourceUrl: url,
          status: "live",
          note: `Live Trading Economics release: ${fullText.slice(0, 120)}`,
        },
      ];
    }
    // Check for retail sales variant: "increased 0.60 percent in July of 2026 over the same month..."
    const retailMatch = fullText.match(
      /(?:increased|decreased|rose|fell)\s+(-?[0-9]+(?:\.[0-9]+)?)\s*(?:percent|%)\s+in\s+([A-Za-z]+)\s+of\s+([0-9]{4})/i
    );
    if (retailMatch) {
      const val = retailMatch[1];
      const m = retailMatch[2];
      const y = retailMatch[3];
      const period = `${y}-${monthNameToNumber(m)}`;
      return [
        {
          period,
          releasePeriod: period,
          value: val,
          sourceUrl: url,
          status: "live",
          note: `Live Trading Economics release description: ${fullText.slice(0, 140)}...`,
        },
      ];
    }
    throw new Error(`Could not parse Trading Economics text for ${key}: ${fullText.slice(0, 100)}`);
  }

  const verb = (match[1] ?? "").toLowerCase();
  const signed = (value: string) => {
    const numeric = Number(value);
    if (numeric === 0 || value.startsWith("-")) return value;
    return ["decreased", "fell", "declined", "dropped", "edged down"].includes(verb) ? `-${value}` : value;
  };
  const latestVal = signed(match[2]);
  const latestMonth = match[3];
  const latestYear = match[4] || match[7] || "2026";
  const prevVal = signed(match[5]);
  const prevMonth = match[6];
  const prevYear = match[7] || match[4] || "2026";

  // PMI is an index level and must remain positive even when the release
  // wording says the index "decreased". The verb describes the change, not
  // the sign of the level itself (e.g. 49.50, not -49.50).
  const normalizedLatestVal = key === "hk_pmi" ? Math.abs(Number(latestVal)).toFixed(2) : latestVal;
  const normalizedPrevVal = key === "hk_pmi" ? Math.abs(Number(prevVal)).toFixed(2) : prevVal;

  const latestPeriod = `${latestYear}-${monthNameToNumber(latestMonth)}`;
  const prevPeriod = `${prevYear}-${monthNameToNumber(prevMonth)}`;

  const obs: Observation[] = [
    {
      period: latestPeriod,
      releasePeriod: latestPeriod,
      value: normalizedLatestVal,
      previousValue: normalizedPrevVal,
      sourceUrl: url,
      status: "live",
      note: `Live Trading Economics release: ${latestMonth} ${latestYear} (${fullText.slice(0, 100)}...)`,
    },
    {
      period: prevPeriod,
      releasePeriod: prevPeriod,
      value: normalizedPrevVal,
      sourceUrl: url,
      status: "live",
      note: `Prior month Trading Economics release: ${prevMonth} ${prevYear}`,
    },
  ];

  return obs;
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      cells.push(cell);
      cell = "";
    } else {
      cell += char;
    }
  }
  cells.push(cell);
  return cells;
}

async function fetchOnsIndustrialProduction(): Promise<Observation[]> {
  const cached = onsCache.get("uk_industrial_production_yoy");
  if (cached) return cached;

  const promise = (async () => {
    const res = await fetch(ONS_IOP_CSV, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`ONS Index of Production returned ${res.status}`);
    const lines = (await res.text()).split(/\r?\n/).filter(Boolean);
    const header = parseCsvLine(lines[0] ?? "");
    const cdids = parseCsvLine(lines[1] ?? "");
    const indexColumn = cdids.indexOf("K222");
    if (indexColumn < 0) throw new Error("ONS Index of Production K222 series was not found");

    const months: Array<{ period: string; value: number }> = [];
    const monthMap: Record<string, string> = { JAN: "01", FEB: "02", MAR: "03", APR: "04", MAY: "05", JUN: "06", JUL: "07", AUG: "08", SEP: "09", OCT: "10", NOV: "11", DEC: "12" };
    for (const line of lines.slice(7)) {
      const cells = parseCsvLine(line);
      const match = cells[0]?.match(/^(\d{4}) ([A-Z]{3})$/);
      const value = Number(cells[indexColumn]);
      if (!match || !monthMap[match[2]] || !Number.isFinite(value)) continue;
      months.push({ period: `${match[1]}-${monthMap[match[2]]}`, value });
    }

    const byPeriod = new Map(months.map((item) => [item.period, item.value]));
    const observations: Observation[] = [];
    for (const { period, value } of months) {
        const [year, month] = period.split("-");
        const prior = byPeriod.get(`${Number(year) - 1}-${month}`);
        if (prior === undefined || prior === 0) continue;
        observations.push({
          period,
          releasePeriod: period,
          value: (((value - prior) / Math.abs(prior)) * 100).toFixed(2),
          sourceUrl: ONS_IOP_DATASET,
          status: "live" as const,
          note: `ONS K222 seasonally adjusted production index YoY: ${value} vs ${prior} (${Number(year) - 1}-${month})`,
        });
    }

    observations.splice(0, Math.max(0, observations.length - 12));
    observations.reverse();

    if (!observations.length) throw new Error(`ONS Index of Production returned no YoY observations (columns: ${header.length})`);
    return observations;
  })();
  onsCache.set("uk_industrial_production_yoy", promise);
  return promise;
}

/**
 * Fetch and parse Eurostat Industrial Production series
 */
async function fetchEurostatIndustrial(key: string): Promise<Observation[]> {
  const geo = key.startsWith("de_") ? "DE" : "FR";
  const url = `${EUROSTAT_INDUSTRIAL_API}?geo=${geo}&freq=M&indic_bt=PRD&nace_r2=B-D&s_adj=SCA&unit=I21&sinceTimePeriod=2024-01`;
  const res = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Eurostat API returned ${res.status}`);

  const data = (await res.json()) as any;
  const timeIndex = data?.dimension?.time?.category?.index ?? {};
  const values = data?.value ?? {};

  const sorted = Object.entries(timeIndex).sort((a: any, b: any) => a[1] - b[1]);
  if (!sorted.length) throw new Error(`No Eurostat observations for ${geo}`);

  // Calculate year-on-year % change if 12-month lag exists, or return index level
  const byPeriod = new Map<string, number>();
  for (const [period, idx] of sorted as [string, string | number][]) {
    const val = (values as Record<string, number>)[String(idx)];
    if (val !== undefined && val !== null) {
      byPeriod.set(period, Number(val));
    }
  }

  const periods = Array.from(byPeriod.keys()).sort();
  const obs: Observation[] = [];
  for (const curPeriod of periods) {
    const [y, m] = curPeriod.split("-");
    const prevYearPeriod = `${parseInt(y, 10) - 1}-${m}`;
    const curVal = byPeriod.get(curPeriod)!;
    const prevVal = byPeriod.get(prevYearPeriod);

    if (prevVal === undefined || prevVal === 0) continue;
    const yoy = ((curVal - prevVal) / Math.abs(prevVal)) * 100;
    obs.push({
      period: curPeriod,
      releasePeriod: curPeriod,
      value: yoy.toFixed(2),
      sourceUrl: "https://ec.europa.eu/eurostat/databrowser/view/sts_inpr_m/default/table?lang=en",
      status: "live",
      note: `Eurostat sts_inpr_m I21 index YoY: ${curVal} vs ${prevVal} (${prevYearPeriod})`,
    });
  }

  return obs.reverse();
}

/**
 * Fetch Bank of England official Bank Rate
 */
async function fetchBankOfEnglandRate(): Promise<Observation[]> {
  const url = "https://www.bankofengland.co.uk/boeapps/database/Bank-Rate.asp";
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Bank of England returned ${res.status}`);

  const html = await res.text();
  const text = stripHtml(html);
  const match = text.match(/Current official Bank Rate\s+([0-9]+(?:\.[0-9]+)?)%/i);
  if (!match) throw new Error("Could not parse Bank of England Bank Rate");

  const currentRate = match[1];
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const period = `${y}-${m}`;

  return [
    {
      period,
      releasePeriod: period,
      value: currentRate,
      sourceUrl: url,
      status: "live",
      note: `Bank of England official Bank Rate as of ${period}`,
    },
  ];
}

/**
 * Dispatcher to route indicator series to live providers
 */
export async function fetchSeries(key: string): Promise<Observation[]> {
  if (key.startsWith("hk_")) {
    if (key === "hk_pmi") return fetchTradingEconomicsSeries("hk_pmi");
    if (key === "hk_cpi_yoy") {
      return fetchCsdSeries(
        "510-60001",
        (row) => row.sv === "CC_CM_1920" && row.svDesc === "Year-on-year % change",
        "Composite CPI YoY"
      );
    }
    if (key === "hk_unemployment") {
      return fetchCsdSeries(
        "210-06103",
        (row) => row.sv === "UR" && row.AGEDesc === "Total" && row.SEXDesc === "Total",
        "Total Unemployment Rate"
      );
    }
    if (key === "hk_underemployment") {
      return fetchCsdSeries(
        "210-06103",
        (row) => row.sv === "UDR" && row.AGEDesc === "Total" && row.SEXDesc === "Total",
        "Total Underemployment Rate"
      );
    }
    if (key === "hk_retail_volume_yoy") {
      return fetchCsdSeries(
        "620-67001",
        (row) => row.sv === "VOL_IDX_RS" && row.svDesc === "Year-on-year % change",
        "Retail Sales Volume YoY"
      );
    }
    if (key === "hk_exports_yoy") {
      return fetchCsdSeries(
        "410-50001",
        (row) => row.sv === "VAL_TX" && row.svDesc === "Year-on-year % change",
        "Total Exports YoY"
      );
    }
    if (key === "hk_imports_yoy") {
      return fetchCsdSeries(
        "410-50001",
        (row) => row.sv === "VAL_IM" && row.svDesc === "Year-on-year % change",
        "Imports YoY"
      );
    }
    return fetchCsdSeries(
      "410-50001",
      (row) => row.sv === "BAL" && row.svDesc === "HK$ million",
      "Trade Balance"
    );
  }

  if (key.startsWith("cn_")) {
    return fetchTradingEconomicsSeries(key);
  }

  if (key === "uk_industrial_production_yoy") {
    try {
      return await fetchOnsIndustrialProduction();
    } catch (error) {
      console.warn(`[Macro] ONS UK industrial production fallback: ${error instanceof Error ? error.message : String(error)}`);
      return fetchTradingEconomicsSeries(key);
    }
  }

  if (key === "de_industrial_production_yoy" || key === "fr_industrial_production_yoy") {
    return fetchEurostatIndustrial(key);
  }

  if (key === "uk_bank_rate") {
    return fetchBankOfEnglandRate();
  }

  if (key in TE_URLS) {
    return fetchTradingEconomicsSeries(key);
  }

  return fetchFredSeries(key);
}

/**
 * Generate fund-manager investment implication from an observation change
 */
function generateImplication(
  label: string,
  category: string,
  direction: "up" | "down" | "unchanged",
  unit: string,
  absVal: number
): { summary: string; implication: string; urgency: "high" | "medium" | "routine" } {
  if (category === "Inflation") {
    if (direction === "up") {
      return {
        summary: `${label} edged higher by ${Math.abs(absVal).toFixed(2)}${unit.includes("%") ? "pp" : "%"}, signalling persistent price pressures.`,
        implication: "Hawkish policy tilt: reinforces terminal rate expectations, weighs on duration assets, and favors cash/short-duration yields.",
        urgency: absVal > 0.4 ? "high" : "medium",
      };
    } else if (direction === "down") {
      return {
        summary: `${label} cooled by ${Math.abs(absVal).toFixed(2)}${unit.includes("%") ? "pp" : "%"}, confirming disinflationary momentum.`,
        implication: "Dovish tailwind: expands policy easing scope, steepens yield curves, and provides relief for growth equities.",
        urgency: absVal < -0.4 ? "high" : "medium",
      };
    }
  }

  if (category === "Labour") {
    if (direction === "up") {
      return {
        summary: `${label} rose by ${Math.abs(absVal).toFixed(2)}pp, reflecting cooling hiring and labor slack.`,
        implication: "Softening consumer backdrop: raises downside growth risk, accelerates rate-cut timetable, and advises caution on cyclical discretionary.",
        urgency: "medium",
      };
    } else if (direction === "down") {
      return {
        summary: `${label} fell by ${Math.abs(absVal).toFixed(2)}pp, indicating firm employment demand.`,
        implication: "Resilient domestic demand: supports wage stability and services revenue, delaying monetary policy easing.",
        urgency: "routine",
      };
    }
  }

  if (category === "Activity" || category === "Production") {
    if (direction === "up") {
      return {
        summary: `${label} advanced by ${Math.abs(absVal).toFixed(2)} pts, signaling expansionary factory momentum.`,
        implication: "Pro-cyclical upside: supports industrial earnings, commodities, and regional logistics suppliers.",
        urgency: "medium",
      };
    } else {
      return {
        summary: `${label} slipped by ${Math.abs(absVal).toFixed(2)} pts, reflecting softening new orders.`,
        implication: "Cyclical headwind: trims inventory restocking appetite; consider defensive asset positioning.",
        urgency: "medium",
      };
    }
  }

  if (category === "Monetary") {
    return {
      summary: `${label} adjusted by ${absVal.toFixed(2)}pp to reflect central bank policy guidance.`,
      implication: "Direct discount rate impact: resets sovereign debt benchmark curves and currency carry-trade flows.",
      urgency: Math.abs(absVal) > 0 ? "high" : "routine",
    };
  }

  return {
    summary: `${label} changed by ${absVal >= 0 ? "+" : ""}${absVal.toFixed(2)} in the latest release period.`,
    implication: "Macro regime input: incorporates into multi-asset asset allocation risk models.",
    urgency: "routine",
  };
}

/**
 * Main ingestion and refresh orchestrator
 */
export async function refreshMacroData(geography?: string) {
  csdTableCache.clear();
  fredCache.clear();
  onsCache.clear();

  await db.ensureMacroIndicators(MACRO_DEFINITIONS);
  const indicators = await db.getMacroIndicators();
  const byKey = new Map(indicators.map((i) => [i.key, i]));

  const definitions =
    geography && geography !== "All"
      ? MACRO_DEFINITIONS.filter((d) => d.geography === geography)
      : MACRO_DEFINITIONS;

  const startedAt = new Date();
  const notificationsToInsert: any[] = [];

  const results = await Promise.all(
    definitions.map(async (def) => {
      try {
        const obsList = await fetchSeries(def.key);
        const indicator = byKey.get(def.key);
        if (!indicator || !obsList.length) {
          throw new Error("No valid observations returned");
        }

        for (const obs of obsList) {
          await db.saveMacroObservation({
            indicatorId: indicator.id,
            period: obs.period,
            releasePeriod: obs.releasePeriod,
            value: obs.value,
            previousValue: obs.previousValue ?? null,
            sourceUrl: obs.sourceUrl,
            status: obs.status,
            note: obs.note,
            fetchedAt: new Date(),
          });
        }

        // Generate vertical notification card if we have at least 1 observation
        const latest = obsList[0];
        const previous = obsList[1] ?? null;
        const comp = previous ? compareValues(def.unit, latest.value, previous.value) : null;
        const isFresh = isJune2026OrLater(latest.period) ? 1 : 0;

        const delta = comp?.absolute ?? 0;
        const dir = comp?.direction ?? "unchanged";
        const meta = generateImplication(def.label, def.category, dir, def.unit, delta);

        notificationsToInsert.push({
          indicatorId: indicator.id,
          geography: def.geography,
          indicatorKey: def.key,
          indicatorLabel: def.label,
          category: def.category,
          period: latest.period,
          value: latest.value,
          previousValue: previous?.value ?? null,
          changeLabel: comp?.label ?? "n/a",
          direction: dir,
          urgency: meta.urgency,
          summary: meta.summary,
          implication: meta.implication,
          sourceName: def.sourceName,
          sourceUrl: latest.sourceUrl || def.sourceUrl,
          isFresh,
        });

        return {
          key: def.key,
          message: `${def.key}: ${obsList.length} observations loaded (latest: ${latest.period})`,
          saved: obsList.length,
        };
      } catch (err: any) {
        return {
          key: def.key,
          message: `${def.key}: ${err instanceof Error ? err.message : "refresh failed"}`,
          saved: 0,
        };
      }
    })
  );

  // Bulk save notifications into updateNotifications table
  if (notificationsToInsert.length > 0) {
    // This series previously had two vintages persisted under different
    // periods. Keep one current France production card after normalization so
    // the feed cannot show conflicting values for the same source series.
    for (const indicatorKey of ["uk_industrial_production_yoy", "fr_industrial_production_yoy"]) {
      if (notificationsToInsert.some((item) => item.indicatorKey === indicatorKey)) {
        await db.deleteNotificationsForIndicator(indicatorKey);
      }
    }
    await db.saveUpdateNotifications(notificationsToInsert);
  }

  const saved = results.reduce((t, r) => t + r.saved, 0);
  const messages = results.map((r) => r.message);
  const failed = results.filter((r) => r.saved === 0).length;
  const completedAt = new Date();

  await db.recordRefreshRun({
    status: failed === 0 ? "success" : saved > 0 ? "partial" : "failed",
    indicatorsChecked: results.length,
    observationsSaved: saved,
    message: messages.join(" | "),
    completedAt,
  });

  return {
    checked: results.length,
    saved,
    failed,
    messages,
    startedAt: startedAt.toISOString(),
    completedAt: completedAt.toISOString(),
  };
}
