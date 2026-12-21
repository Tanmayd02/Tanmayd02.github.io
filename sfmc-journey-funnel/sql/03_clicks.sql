/* Step 3 — First click
   Target DE : Journey_Send_Log
   Action    : Update
*/
SELECT
    l.JobID, l.ListID, l.BatchID, l.SubscriberID,
    MIN(c.EventDate) AS FirstClickDate
FROM Journey_Send_Log l
INNER JOIN _Click c
    ON  c.JobID        = l.JobID
    AND c.ListID       = l.ListID
    AND c.BatchID      = l.BatchID
    AND c.SubscriberID = l.SubscriberID
WHERE l.FirstClickDate IS NULL
  AND c.EventDate >= DATEADD(DAY, -3, GETDATE())
GROUP BY l.JobID, l.ListID, l.BatchID, l.SubscriberID
