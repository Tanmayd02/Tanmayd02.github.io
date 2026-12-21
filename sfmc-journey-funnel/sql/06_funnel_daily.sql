/* Step 6a — Daily funnel
   Target DE : Journey_Funnel_Daily
   Action    : Overwrite
   Last 400 days by send date. Engagement is credited to the SEND date, so recent days keep filling in.
*/
SELECT
    JourneyID,
    MAX(JourneyName)                   AS JourneyName,
    VersionNumber,
    ActivityID,
    MAX(ActivityName)                  AS ActivityName,
    CONVERT(DATE, SentDate)            AS SendDate,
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
WHERE SentDate >= DATEADD(DAY, -400, GETDATE())
GROUP BY JourneyID, VersionNumber, ActivityID, CONVERT(DATE, SentDate)
