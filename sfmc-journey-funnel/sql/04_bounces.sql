/* Step 4 — Bounces
   Target DE : Journey_Send_Log
   Action    : Update
   BounceCategory values: Hard bounce, Soft bounce, Block bounce, Technical/Other bounce, Unknown bounce
*/
SELECT
    l.JobID, l.ListID, l.BatchID, l.SubscriberID,
    MIN(b.EventDate)      AS BounceDate,
    MAX(b.BounceCategory) AS BounceCategory
FROM Journey_Send_Log l
INNER JOIN _Bounce b
    ON  b.JobID        = l.JobID
    AND b.ListID       = l.ListID
    AND b.BatchID      = l.BatchID
    AND b.SubscriberID = l.SubscriberID
WHERE l.BounceDate IS NULL
  AND b.EventDate >= DATEADD(DAY, -3, GETDATE())
GROUP BY l.JobID, l.ListID, l.BatchID, l.SubscriberID
