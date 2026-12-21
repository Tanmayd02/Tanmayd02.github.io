/* Step 6b — All-time funnel per journey version and email
   Target DE : Journey_Funnel_Summary
   Action    : Overwrite
   FirstSendDate gives the dashboard a step order (data views don't store canvas position).
*/
SELECT
    JourneyID,
    MAX(JourneyName)                   AS JourneyName,
    VersionNumber,
    ActivityID,
    MAX(ActivityName)                  AS ActivityName,
    MIN(SentDate)                      AS FirstSendDate,
    MAX(SentDate)                      AS LastSendDate,
    COUNT(*)                                                       AS Sent,
    SUM(CASE WHEN BounceDate     IS NULL     THEN 1 ELSE 0 END)    AS Delivered,
    SUM(CASE WHEN FirstOpenDate  IS NOT NULL THEN 1 ELSE 0 END)    AS UniqueOpens,
    SUM(CASE WHEN FirstClickDate IS NOT NULL THEN 1 ELSE 0 END)    AS UniqueClicks,
    SUM(CASE WHEN BounceDate     IS NOT NULL THEN 1 ELSE 0 END)    AS Bounces,
    SUM(CASE WHEN UnsubDate      IS NOT NULL THEN 1 ELSE 0 END)    AS Unsubs,
    CAST(AVG(CASE WHEN FirstClickDate IS NOT NULL
                  THEN DATEDIFF(MINUTE, SentDate, FirstClickDate) / 60.0 END)
         AS DECIMAL(18,2))                                         AS AvgHoursToClick
FROM Journey_Send_Log
GROUP BY JourneyID, VersionNumber, ActivityID
