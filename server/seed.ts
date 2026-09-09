import { refreshMacroData, REGIONS } from "./macro";
import * as db from "./db";

async function main() {
  console.log("=== Initializing Macro Database & Ingesting Live Data ===");

  for (const region of REGIONS) {
    console.log(`\n--- Fetching live series for: ${region} ---`);
    try {
      const res = await refreshMacroData(region);
      console.log(`Region ${region}: saved ${res.saved} observations, checked ${res.checked}. Status:`, res.failed === 0 ? "SUCCESS" : "PARTIAL");
    } catch (err: any) {
      console.error(`Region ${region} failed:`, err?.message || err);
    }
  }

  const overview = await db.getCrossRegionOverview();
  console.log("\n=== Cross-Region Overview Summary ===");
  console.log(`Total regions: ${overview.regions.length}`);
  console.log(`Total vertical notifications created: ${overview.totalNotifications}`);
  console.log(`High urgency events: ${overview.highUrgencyCount}`);

  for (const r of overview.regions) {
    console.log(`  - ${r.geography}: ${r.indicatorCount} indicators, ${r.freshCount} fresh updates, top: ${r.topUpdate?.indicatorLabel || 'none'}`);
  }

  process.exit(0);
}

main().catch(err => {
  console.error("Seed script fatal error:", err);
  process.exit(1);
});
