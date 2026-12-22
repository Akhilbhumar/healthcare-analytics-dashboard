# Power BI Desktop Build Guide

Recreate the interactive executive dashboard in **Power BI Desktop** using the cleaned CSV files in `data/processed/` and the DAX library in [`dax_measures.dax`](dax_measures.dax).

## 1. Star-Schema Data Model

```mermaid
erDiagram
    departments ||--o{ admissions : "1:M (department_id)"
    departments ||--o{ doctors : "1:M (department_id)"
    doctors ||--o{ admissions : "1:M (doctor_id)"
    patients ||--o{ admissions : "1:M (patient_id)"
    dim_date ||--o{ admissions : "1:M active (admission_date)"
    dim_date ||..o{ admissions : "1:M inactive (discharge_date)"
```

### Date Dimension (`dim_date`) — New Table DAX
```dax
dim_date =
ADDCOLUMNS (
    CALENDAR ( DATE ( 2024, 1, 1 ), DATE ( 2025, 12, 31 ) ),
    "Year", YEAR ( [Date] ),
    "Quarter", "Q" & QUARTER ( [Date] ),
    "Month No", MONTH ( [Date] ),
    "Month", FORMAT ( [Date], "MMM YYYY" ),
    "YearMonthSort", FORMAT ( [Date], "YYYYMM" ),
    "Day of Week", FORMAT ( [Date], "ddd" ),
    "Is Weekend", IF ( WEEKDAY ( [Date], 2 ) >= 6, "Weekend", "Weekday" )
)
```
> Mark `dim_date` as a **Date Table** on `[Date]`, and sort `[Month]` by `[YearMonthSort]`.

## 2. Create the `_Measures` Table
1. Click **Enter Data** → name the table `_Measures`.
2. Paste each measure from [`dax_measures.dax`](dax_measures.dax).
3. Apply formatting:
   - `%` measures → `0.0%`
   - Revenue/Cost → `$#,##0`
   - Admissions/Discharges → `#,##0`

## 3. Recommended 3-Page Report Layout

### Page 1 — Executive Operations Overview
- **Top KPI Row (6 Cards):** Total Admissions, Total Discharges, Bed Occupancy %, Avg Waiting Time (min), 30-Day Readmission Rate %, Total Revenue (USD).
- **Slicers (Left or Header Bar):** Date Range (Year/Quarter), Department, Admission Type, Insurance Type.
- **Visual 1 (Line Chart):** Monthly Admissions vs. Discharges (`dim_date[Month]`).
- **Visual 2 (Clustered Bar Chart):** Department-wise Patient Volume & Bed Occupancy %.
- **Visual 3 (Bullet / Bar + Line Combo):** Avg Waiting Time by Department with `sla_wait_minutes` reference marker.
- **Visual 4 (Donut Chart):** Admission Type Split (`Emergency`, `Elective`, `Urgent`, `Transfer`).

### Page 2 — Clinical Quality & Readmissions
- **Matrix Heatmap:** Department × Age Group showing `30-Day Readmission Rate %` (conditional formatting: green → yellow → red).
- **Bar Chart:** Top 10 Diagnoses by Readmission Cost (USD).
- **Scatter Plot:** Avg Length of Stay vs. Readmission Rate % by Department (bubble size = Admissions).
- **Column Chart:** Readmission Rate by Discharge Outcome (highlights `AMA` risk).

### Page 3 — Physician & Financial Performance
- **Table Visual:** Doctor Scorecard (Name, Dept, Specialty, Patients Managed, Avg LOS, Readmit %, Satisfaction, Revenue).
- **Stacked Column Chart:** Insurance Payer Revenue Share by Department.
- **Drill-Through Page:** Individual Department Detail (patient list, daily wait trend, SLA breach log).
