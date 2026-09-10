# Reports and Release Monitoring

## Manual 30-day reports

Reports are generated only when the user clicks **Generate 30-Day Report**. At that moment the server captures `generatedAt` and summarizes the rolling interval from `generatedAt - 30 days` through `generatedAt`. The report stores the exact `windowStart`, `windowEnd`, filters, source links, and update items, so a previously generated snapshot remains auditable even after the live dashboard changes.

The report tab supports region, category, and urgency filters. Reports are ordered newest first and can be opened as a snapshot or downloaded as Markdown. Each selected snapshot also provides a **PDF Brief** download for client meetings. The PDF preserves the exact server-captured window and filters, then presents an executive summary, headline metrics, a portfolio-manager readout prioritizing high-urgency items, a detailed update register, source links, and a discussion-use disclaimer. The PDF is generated on demand from the stored report snapshot, so it remains consistent with the Markdown export and does not silently incorporate later live data.

Report generation is intentionally not connected to the monitoring cron; a later live release becomes part of a report only when the user manually generates another report.

## Release monitoring

The dashboard includes deterministic monitors for `us_cpi_yoy` and `uk_industrial_production_yoy`. A monitor refreshes the appropriate live source, compares the latest period and value with the previous stored state, and records a successful no-change check or a detected release/revision. Monitoring runs and source errors are stored in `monitoringRuns`; the dashboard displays each target’s release window, last check, status, and last detected value.

The scheduled callback is `POST /api/scheduled/release-monitor`. It accepts only authenticated Manus cron callers, runs with release-window gating, and is idempotent. Manual **Run Monitor Now** bypasses release-window gating for operational testing.

## Synthetic US CPI test feed

The Test Feed controls insert isolated simulation rows labelled `Simulation — BLS CPI` with period `SIM-2026-08`. The release and revision actions exercise the same notification query and `NEW` badge path used by live updates. Reset removes only rows marked as simulation and does not alter official observations or notifications.

The recommended test sequence is to simulate a release, confirm that the card is newest and marked `NEW`, click it to dismiss the label, simulate a revision to make the revision `NEW` again, and then reset the simulation.

Simulation rows are deliberately isolated from official analytics. They remain visible in the global feed so the badge and recency behavior can be tested, but they are excluded from report generation, regional freshness ratios, regional notification totals, overview notification totals, high-urgency counters, and the feed item counter. Reset removes the synthetic observations, notifications, and report items without touching official data.

## Scheduling checklist

After the site is deployed, create a managed heartbeat job targeting `/api/scheduled/release-monitor` with a five-minute cadence during the configured release window. The callback itself skips checks outside the configured window, so the schedule is safe to leave enabled while the window configuration is updated for future releases. Keep the job’s returned task UID in `monitoringConfigs.scheduleTaskUid` if the job is later edited or removed.

No external email or messaging destination is configured by default. The dashboard feed and monitoring history are the initial alert surfaces; an email, Slack, or other destination can be attached later through a separate server-side notification adapter.
