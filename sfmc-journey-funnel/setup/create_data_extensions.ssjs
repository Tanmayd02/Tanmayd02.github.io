<script runat="server">
/*
  Journey Funnel Reporting: one-time setup
  Creates the 3 data extensions this package uses.

  HOW TO RUN
  1. Content Builder > Create > Content Blocks > HTML  (or a CloudPage you then delete).
  2. Paste this whole file, Preview it once. Output shows each DE's status.
  3. Optional: set FOLDER_ID to a Data Extensions folder CategoryID (0 = root).
  Run it once per business unit. Re-running reports "already exists" and changes nothing.
*/
Platform.Load("core", "1.1.1");
var api = new Script.Util.WSProxy();
var FOLDER_ID = 0;

function T(n, len, pk) { return { Name: n, FieldType: "Text", MaxLength: len, IsPrimaryKey: !!pk, IsRequired: !!pk }; }
function N(n, pk)      { return { Name: n, FieldType: "Number", IsPrimaryKey: !!pk, IsRequired: !!pk }; }
function D(n, pk)      { return { Name: n, FieldType: "Date", IsPrimaryKey: !!pk, IsRequired: !!pk }; }
function DEC(n)        { return { Name: n, FieldType: "Decimal", Precision: 18, Scale: 2 }; }

var DES = [
  {
    Name: "Journey_Send_Log", CustomerKey: "Journey_Send_Log",
    Description: "One row per journey email send, enriched with first open/click, bounce and unsub. Grows past the 6-month data view window.",
    Fields: [
      N("JobID", 1), N("ListID", 1), N("BatchID", 1), N("SubscriberID", 1),
      T("SubscriberKey", 254), T("Domain", 100),
      T("JourneyID", 36), T("VersionID", 36), T("JourneyName", 200), N("VersionNumber"),
      T("ActivityID", 36), T("ActivityName", 200), T("ActivityObjectID", 36),
      D("SentDate"), D("FirstOpenDate"), D("FirstClickDate"),
      D("BounceDate"), T("BounceCategory", 50), D("UnsubDate")
    ]
  },
  {
    Name: "Journey_Funnel_Daily", CustomerKey: "Journey_Funnel_Daily",
    Description: "Funnel counts per journey version, email activity and send date.",
    Fields: [
      T("JourneyID", 36), T("JourneyName", 200), N("VersionNumber", 1),
      T("ActivityID", 36, 1), T("ActivityName", 200), D("SendDate", 1),
      N("Sent"), N("Delivered"), N("UniqueOpens"), N("UniqueClicks"),
      N("Bounces"), N("Unsubs"), DEC("AvgHoursToClick")
    ]
  },
  {
    Name: "Journey_Funnel_Summary", CustomerKey: "Journey_Funnel_Summary",
    Description: "All-time funnel per journey version and email activity. Read by the dashboard CloudPage.",
    Fields: [
      T("JourneyID", 36), T("JourneyName", 200), N("VersionNumber", 1),
      T("ActivityID", 36, 1), T("ActivityName", 200),
      D("FirstSendDate"), D("LastSendDate"),
      N("Sent"), N("Delivered"), N("UniqueOpens"), N("UniqueClicks"),
      N("Bounces"), N("Unsubs"), DEC("AvgHoursToClick")
    ]
  }
];

for (var i = 0; i < DES.length; i++) {
  var d = DES[i];
  var exists = api.retrieve("DataExtension", ["CustomerKey"], { Property: "CustomerKey", SimpleOperator: "equals", Value: d.CustomerKey });
  if (exists && exists.Results && exists.Results.length) { Write(d.Name + ": already exists, skipped<br>"); continue; }
  var def = { Name: d.Name, CustomerKey: d.CustomerKey, Description: d.Description, IsSendable: false, Fields: d.Fields };
  if (FOLDER_ID) def.CategoryID = FOLDER_ID;
  try {
    var r = api.createItem("DataExtension", def);
    Write(d.Name + ": " + r.Status + (r.Results && r.Results[0] ? " — " + r.Results[0].StatusMessage : "") + "<br>");
  } catch (e) {
    Write(d.Name + ": ERROR " + Stringify(e) + "<br>");
  }
}
</script>
