// =============================================================================
// Power Query M Transformation Steps (raw_admissions.csv -> clean Fact table)
// Paste into Power BI Desktop: Home -> Transform Data -> Advanced Editor
// =============================================================================
let
    Source = Csv.Document(
        File.Contents("C:\path\to\healthcare-analytics-dashboard\data\raw\raw_admissions.csv"),
        [Delimiter = ",", Encoding = 65001, QuoteStyle = QuoteStyle.Csv]
    ),
    PromotedHeaders = Table.PromoteHeaders(Source, [PromoteAllScalars = true]),
    ChangedTypes = Table.TransformColumnTypes(
        PromotedHeaders,
        {
            {"admission_id", type text},
            {"patient_id", type text},
            {"department_id", type text},
            {"doctor_id", type text},
            {"admission_date", type date},
            {"discharge_date", type date},
            {"admission_type", type text},
            {"severity_level", type text},
            {"diagnosis", type text},
            {"treatment_category", type text},
            {"waiting_time_minutes", Int64.Type},
            {"length_of_stay_days", Int64.Type},
            {"total_cost_usd", Currency.Type},
            {"insurance_type", type text},
            {"discharge_outcome", type text},
            {"patient_satisfaction", type number}
        }
    ),
    RemovedDuplicates = Table.Distinct(ChangedTypes, {"admission_id"}),
    TrimmedAndStandardized = Table.TransformColumns(
        RemovedDuplicates,
        {
            {"admission_type", each Text.Proper(Text.Trim(_)), type text},
            {"discharge_outcome", each if Text.Upper(Text.Trim(_)) = "AMA" then "AMA" else Text.Proper(Text.Trim(_)), type text}
        }
    ),
    ReplaceNegativeWaits = Table.ReplaceValue(
        TrimmedAndStandardized,
        each [waiting_time_minutes],
        each if [waiting_time_minutes] <> null and [waiting_time_minutes] < 0 then null else [waiting_time_minutes],
        Replacer.ReplaceValue,
        {"waiting_time_minutes"}
    ),
    AddedLOSCheck = Table.AddColumn(
        ReplaceNegativeWaits,
        "LOS_Validated",
        each Duration.Days([discharge_date] - [admission_date]),
        Int64.Type
    ),
    FilteredValidStays = Table.SelectRows(AddedLOSCheck, each [LOS_Validated] >= 1)
in
    FilteredValidStays
