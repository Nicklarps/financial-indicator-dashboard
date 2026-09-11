# Dashboard senior review findings — 2026-09-11

## Verified defects

1. **Mobile horizontal overflow:** at 375px, the top branding row and tab navigation extend beyond the viewport. The screenshot visibly clips the brand badge and the Regional Indicators tab, so the dashboard is not mobile-safe.
2. **Feed count mismatch:** the UI shows `Vertical Update Notifications 39 Active` while the feed header shows `40 items`. This is because the overview uses distinct indicator counts while the feed header uses raw notification rows. The two labels need to distinguish official indicators from notification rows or use the same denominator.
3. **Feed cards use `role="button"` without keyboard semantics:** notification cards are clickable but are rendered as non-button divs. They need keyboard activation and focus styles, or should be converted to buttons while preserving nested release links.
4. **Data freshness label is misleading:** the UI says `Zero Stale Data` while the feed and regional data include historical rows. This should be renamed to a precise statement such as `All latest releases live` or `No stale latest values`.
5. **Monthly comparison wording is wrong for some indicators:** Hong Kong PMI displays `-2.94%` while the narrative says `slipped by 1.50 pts`; PMI is an index and should show a point change, not a relative percentage. This comes from comparison formatting treating `index (50 = neutral)` as a non-point unit.
6. **Release monitor / report and calendar queries are intentionally gated by tab, but overview and notification polling run continuously.** This is acceptable for freshness, but the 20-second feed polling plus a 30-second overview poll should avoid duplicated payloads and show a clear in-flight refresh state.

## Performance observation

The production client bundle is approximately 1.18 MB minified before gzip, primarily because Recharts is imported into the main Home module. A full code-split of the dashboard tabs is a larger refactor; the immediate safe fix is to reduce avoidable duplicate UI payloads and keep expensive chart rendering limited to visible cards/detail views.

## Visual positives

The desktop layout has clear hierarchy, a coherent dark fund-manager palette, strong region/status grouping, and useful source attribution. The right-side executive briefing adds decision context without overwhelming the main feed.

## Review scope

Desktop 1280x900, mobile 375x812, live dashboard DOM snapshot, TypeScript/test/build checks, and API-level overview/feed responses.
