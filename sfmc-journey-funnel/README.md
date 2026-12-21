# Journey funnel reporting for SFMC

Per-email funnel reporting for every Journey Builder journey: sent → delivered → opened → clicked, plus bounces, unsubscribes and time-to-click, by journey **version**. History is kept past the 6-month data view limit.

```
_Sent + _JourneyActivity + _Journey ──► Journey_Send_Log  (1 row per send)
_Open / _Click / _Bounce / _Unsubscribe ──► (update the same rows)
Journey_Send_Log ──► Journey_Funnel_Daily  +  Journey_Funnel_Summary
Journey_Funnel_Summary / Daily ──► CloudPage dashboard
```

## Files

| File | What it is |
|---|---|
| `setup/create_data_extensions.ssjs` | Creates the 3 DEs via WSProxy (run once) |
| `sql/01_sends.sql` | Journey sends → `Journey_Send_Log` (Update) |
| `sql/02_opens.sql` … `05_unsubs.sql` | Stamp first open, first click, bounce, unsub (Update) |
| `sql/06_funnel_daily.sql` | → `Journey_Funnel_Daily` (Overwrite) |
| `sql/07_funnel_summary.sql` | → `Journey_Funnel_Summary` (Overwrite) |
| `cloudpage/funnel_dashboard.html` | Dashboard CloudPage (SSJS + AMPscript) |

## Setup (about 30 minutes)

1. **Create the DEs.** Paste `setup/create_data_extensions.ssjs` into an HTML content block and preview it. Or create them by hand from the field lists in that file.
2. **Retention.** On `Journey_Send_Log`, set row-based data retention (13 months is a sensible default). The two funnel DEs are overwritten, so they need none.
3. **Query activities.** Create 7 query activities, one per SQL file. The target DE and action (Update or Overwrite) are in each file's header comment.
4. **Automation.** Build `Journey_Funnel_Reporting` with this order. Keep steps 1–5 sequential, because they all write to the same DE:

   | Step | Activity |
   |---|---|
   | 1 | 01_sends |
   | 2 | 02_opens |
   | 3 | 03_clicks |
   | 4 | 04_bounces |
   | 5 | 05_unsubs |
   | 6 | 06_funnel_daily + 07_funnel_summary (parallel is fine) |

   Schedule it daily at an off-peak hour, and turn on error notifications on the automation.
5. **Backfill (once).** Before scheduling, change `-3` to `-180` in queries 01–05 and run the automation once. On a busy BU, a query can hit the 30-minute timeout. If that happens, run 01 in date chunks: `EventDate >= DATEADD(DAY,-180,GETDATE()) AND EventDate < DATEADD(DAY,-120,GETDATE())`, and so on. Set the lookbacks back to `-3` afterwards.
6. **Dashboard.** Create a CloudPage, paste `cloudpage/funnel_dashboard.html` in Code View, change `ACCESS_KEY`, publish, and open `URL?k=<your key>`.

## Things to know

- **Join logic:** `_Sent.TriggererSendDefinitionObjectID = _JourneyActivity.JourneyActivityObjectID` attributes a send to a journey email. `_JourneyActivity.VersionID = _Journey.VersionID` adds the journey name and version.
- **Engagement goes to the send date.** An email sent on the 1st and clicked on the 10th counts as a click for the 1st. That is the correct way to compare emails, but the last few days will keep rising.
- **Opens are unreliable.** Apple Mail Privacy Protection auto-opens emails. Compare emails on click rate and click-to-open, not open rate.
- **Timezone:** data views and `GETDATE()` both use server time (CST, UTC−6, no daylight saving). The 3-day overlap covers this.
- **Only email activities are covered.** SMS and push use other data views (`_SMSMessageTracking`, `_PushAddress`).
- **Journey entries, goals and exits** aren't in the data views. For conversion, add a step that joins `Journey_Send_Log.SubscriberKey` to your synchronized CRM DE (e.g. Lead `Status = 'Qualified'` after `SentDate`).
- **Dashboard limit:** SSJS `Rows.Retrieve()` returns at most 2,500 rows. The summary DE is small. The daily DE is filtered to the chosen journey.
- **Power BI instead of a CloudPage:** add a Data Extract and a File Transfer to SFTP after step 6, then point Power BI at the files.

## Ideas for v2

- Link-level report: add a `Journey_Click_Log` from `_Click` (URL, LinkName) to see which CTA wins in each email.
- Domain health: deliverability by `Domain` (gmail.com, outlook.com…) to spot inbox-provider blocks early.
- Version compare: put v1 and v2 of the same journey side by side on the dashboard.
- Alerting: a Verification activity that fails the automation if the bounce rate on yesterday's sends is over 5%.
