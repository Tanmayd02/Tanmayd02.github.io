/* Step 2 — First open
   Target DE : Journey_Send_Log
   Action    : Update   (only FirstOpenDate changes; other columns are left as they are)
   Filter is on the OPEN date, so an open today on an email sent 2 months ago is still caught.
   Note: Apple Mail Privacy Protection inflates opens. Treat clicks as the real engagement signal.
*/
SELECT
    l.JobID, l.ListID, l.BatchID, l.SubscriberID,
    MIN(o.EventDate) AS FirstOpenDate
FROM Journey_Send_Log l
INNER JOIN _Open o
    ON  o.JobID        = l.JobID
    AND o.ListID       = l.ListID
    AND o.BatchID      = l.BatchID
    AND o.SubscriberID = l.SubscriberID
WHERE l.FirstOpenDate IS NULL
  AND o.EventDate >= DATEADD(DAY, -3, GETDATE())
GROUP BY l.JobID, l.ListID, l.BatchID, l.SubscriberID
