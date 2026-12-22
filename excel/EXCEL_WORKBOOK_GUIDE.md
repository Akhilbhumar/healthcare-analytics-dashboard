# Advanced Excel Workbook & Analysis Guide

This folder provides Excel-ready summary CSVs alongside instructions to build a dynamic, formula-driven executive workbook (or auto-generate `.xlsx` automatically via `python/03_generate_excel_report.py`).

## Included Excel-Ready Files
| File | Rows | Purpose |
| --- | --- | --- |
| [`department_kpi_summary.csv`](department_kpi_summary.csv) | 8 | Department volume, bed-days, occupancy %, wait time, SLA compliance, readmission rate, revenue |
| [`monthly_trends.csv`](monthly_trends.csv) | 24 | Monthly admissions, discharges, net flow, occupancy %, avg wait, readmission %, revenue |
| [`readmission_by_cohort.csv`](readmission_by_cohort.csv) | 31 | Department × Age Group cohort matrix for heatmaps & PivotTables |

## Essential Advanced Excel Formulas to Showcase

Assuming you load `data/processed/admissions_clean.csv` as an Excel Table named `Admissions` and `data/processed/departments.csv` as `Departments`:

### 1. Lookup Department Name & SLA Target (`XLOOKUP`)
```excel
=XLOOKUP([@department_id], Departments[department_id], Departments[department_name], "Unknown")
=XLOOKUP([@department_id], Departments[department_id], Departments[sla_wait_minutes], 0)
```
*(Legacy Excel alternative using `INDEX/MATCH`):*
```excel
=INDEX(Departments[sla_wait_minutes], MATCH([@department_id], Departments[department_id], 0))
```

### 2. Multi-Condition KPIs (`COUNTIFS`, `AVERAGEIFS`, `SUMIFS`)
```excel
// Total Emergency admissions in 2025 for a department cell $A4:
=COUNTIFS(Admissions[department_id], $A4, Admissions[admission_type], "Emergency", Admissions[admission_date], ">=2025-01-01")

// Average Waiting Time for Cardiology:
=AVERAGEIFS(Admissions[waiting_time_minutes], Admissions[department_id], "DEPT-03")

// Total Revenue from 30-Day Readmissions:
=SUMIFS(Admissions[total_cost_usd], Admissions[readmitted_30d], 1)

// SLA Breach Count:
=SUMPRODUCT((Admissions[department_id]="DEPT-02")*(Admissions[waiting_time_minutes]>25))
```

### 3. Hospital-Wide Weighted Averages (`SUMPRODUCT` + `IFERROR`)
```excel
=IFERROR(SUMPRODUCT(E4:E11, J4:J11) / SUM(E4:E11), 0)
```

### 4. Dynamic Array Filtering (Excel 365)
```excel
=SORT(FILTER(DepartmentSummary, DepartmentSummary[bed_occupancy_pct] >= 80), 9, -1)
```

## PivotTable & Dashboard Setup
1. **Pivot 1 — Dept Occupancy & Volume:** Rows = `department_name`, Values = Count of `admission_id`, Avg `waiting_time_minutes`, Avg `length_of_stay_days`, Sum `total_cost_usd`. Add **Slicers** for `admission_type`, `insurance_type`, and Year.
2. **Pivot 2 — Readmission Heatmap:** Rows = `department_name`, Columns = `age_group`, Values = Avg `readmitted_30d` (formatted as `0.0%`). Apply **Conditional Formatting → Color Scales → Green–Yellow–Red**.
3. **Charts:** Combo Column/Line for Admissions vs. Discharges, Horizontal Bar for Bed Occupancy % with 85% dashed target line, Pie/Doughnut for Payer Mix.

## Automated Excel Builder
Once Python is installed, run:
```bash
pip install -r python/requirements.txt
python python/03_generate_excel_report.py
```
This creates **`excel/Healthcare_Analytics_Report.xlsx`** with live linked formulas, styled KPI cards, conditional formatting, and embedded charts.
