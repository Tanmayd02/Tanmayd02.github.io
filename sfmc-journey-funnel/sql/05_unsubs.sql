/* Step 5 — Unsubscribes attributed to the email that caused them
   Target DE : Journey_Send_Log
   Action    : Update
   _Unsubscribe has no journey fields, so attribution goes through the job/list/batch/subscriber keys.
*/
SELECT
    l.JobID, l.ListID, l.BatchID, l.SubscriberID,
    MIN(u.EventDate) AS UnsubDate
FROM Journey_Send_Log l
INNER JOIN _Unsubscribe u
    ON  u.JobID        = l.JobID
    AND u.ListID       = l.ListID
    AND u.BatchID      = l.BatchID
    AND u.SubscriberID = l.SubscriberID
WHERE l.UnsubDate IS NULL
  AND u.EventDate >= DATEADD(DAY, -3, GETDATE())
GROUP BY l.JobID, l.ListID, l.BatchID, l.SubscriberID
