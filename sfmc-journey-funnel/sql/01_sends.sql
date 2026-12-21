/* Step 1 — Journey sends
   Target DE : Journey_Send_Log
   Action    : Update
   Purpose   : adds every journey email send from the lookback window, with journey + activity names.

   _Sent.TriggererSendDefinitionObjectID = _JourneyActivity.JourneyActivityObjectID ties a send to a journey email.
   Lookback  : 3 days (overlap protects against a missed run). For the first-time backfill, see README.
   Optional  : uncomment the JourneyName filter to report on one client's journeys only.
*/
SELECT
    x.JobID, x.ListID, x.BatchID, x.SubscriberID,
    x.SubscriberKey, x.Domain, x.SentDate,
    x.JourneyID, x.VersionID, x.JourneyName, x.VersionNumber,
    x.ActivityID, x.ActivityName, x.ActivityObjectID
FROM (
    SELECT
        s.JobID, s.ListID, s.BatchID, s.SubscriberID,
        s.SubscriberKey, s.Domain, s.EventDate AS SentDate,
        j.JourneyID, j.VersionID, j.JourneyName, j.VersionNumber,
        ja.ActivityID, ja.ActivityName, ja.JourneyActivityObjectID AS ActivityObjectID,
        ROW_NUMBER() OVER (
            PARTITION BY s.JobID, s.ListID, s.BatchID, s.SubscriberID
            ORDER BY s.EventDate
        ) AS rn
    FROM _Sent s
    INNER JOIN _JourneyActivity ja
        ON ja.JourneyActivityObjectID = s.TriggererSendDefinitionObjectID
    INNER JOIN _Journey j
        ON j.VersionID = ja.VersionID
    WHERE s.EventDate >= DATEADD(DAY, -3, GETDATE())
      -- AND j.JourneyName LIKE 'FTG%'
) x
WHERE x.rn = 1
