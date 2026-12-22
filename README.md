# Healthcare Data Analytics & Patient Insights Dashboard

![SQL](https://img.shields.io/badge/SQL-SQLite%20%7C%20ANSI%20SQL-0F3D5E?style=flat-square)
![Python](https://img.shields.io/badge/Python-Pandas%20%7C%20NumPy-0E9AA7?style=flat-square)
![Power BI](https://img.shields.io/badge/Power%20BI-DAX%20%7C%20Star%20Schema-F2C811?style=flat-square&logoColor=black)
![Excel](https://img.shields.io/badge/Excel-Formulas%20%7C%20PivotTables-217346?style=flat-square)
![Dashboard](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-1F9D7A?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-slate?style=flat-square)

An end-to-end healthcare analytics portfolio project examining **7,049 anonymized patient admission encounters** across **8 hospital departments**, **40 physicians**, and **57 staffed beds** (Jan 2024 – Dec 2025).

> **Live Interactive Dashboard:** After enabling GitHub Pages (see [`docs/RESUME_AND_GITHUB_GUIDE.md`](docs/RESUME_AND_GITHUB_GUIDE.md)), replace this link with:
> `https://<your-github-username>.github.io/healthcare-analytics-dashboard/`

---

## Executive KPI Snapshot

| Metric | Value | Operational Context |
| --- | ---: | --- |
| **Total Admissions** | **7,049** | Cleaned from 7,164 raw messy records (115 duplicates removed) |
| **Total Discharges (in period)** | **6,999** | Average length of stay: **4.56 days** |
| **Hospital Bed Occupancy** | **76.96%** | 32,069 / 41,667 exact overlap bed-days across 57 beds |
| **Avg Waiting Time** | **30.5 min** | Hospital-wide SLA compliance: **55.2%** |
| **30-Day Readmission Rate** | **15.99%** | **1,127** repeat encounters verified via SQL `LAG()` (`0` mismatches) |
| **Total Billed Revenue** | **$52.39M** | **19.9% ($10.42M)** driven by 30-day readmissions |
| **Avg Patient Satisfaction** | **3.94 / 5.0** | Inversely correlated with SLA wait-time breaches |

---

## Key Clinical & Operational Insights

1. **Emergency Wait-Time Bottleneck:** Emergency handles the highest volume (**1,600** admissions, **83.7%** occupancy) yet averages **42.5 min** vs a **25 min SLA** (**18.1%** compliance) — worsening during winter months (Nov–Feb: **45.9 min** vs **40.6 min** off-peak) and weekends.
2. **Readmission Cost Concentration:** Although 30-day readmissions represent **15.99%** of encounters, they generate **$10.42M (19.9%)** of hospital revenue. Highest readmission cost shares occur in **Oncology (28.1%)**, **Cardiology (25.0%)**, and **Neurology (22.5%)**.
3. **Discharge-Outcome Risk Signal:** Patients whose prior discharge was **AMA (Against Medical Advice)** experienced a **40.94%** 30-day readmission rate — roughly **10.7 percentage points higher** than patients discharged as Recovered (**30.21%**) or Improved (**30.15%**).
4. **Chronic Senior Vulnerability:** Senior patients (**60–74**) with chronic conditions show a **21.97%** readmission rate and **$11,622** avg stay cost vs **12.61%** and **$5,075** for non-chronic young adults (**18–39**).

---

## Architecture & Workflow

```mermaid
flowchart LR
    A["Raw CSVs (Messy)\n7,164 adm / 4,240 pat"] --> B["Python Cleaning\nPandas & NumPy"]
    B --> C["Clean Star Schema\ndata/processed/ + healthcare.db"]
    C --> D["SQL Analytics\n18 Verified Queries"]
    C --> E["Python EDA & Charts\nMatplotlib & Seaborn"]
    C --> F["Power BI Desktop\nDAX + Power Query M"]
    C --> G["Advanced Excel\nFormulas, Pivots, Charts"]
    C --> H["Interactive Web Dashboard\nindex.html (GitHub Pages)"]
```

---

## Project Structure

```text
healthcare-analytics-dashboard/
├── index.html                        # Interactive Power BI-style web dashboard (GitHub Pages root)
├── dashboard/
│   ├── styles.css                    # Executive light/dark responsive styling
│   ├── app.js                        # Cross-filtering SVG charts, KPIs, heatmap, table, CSV export
│   └── data.js                       # Compact offline-ready dataset (no CORS/fetch issues)
├── data/
│   ├── raw/                          # Intentionally messy raw CSVs (nulls, duplicates, casing, negative waits)
│   ├── processed/                    # Clean star-schema dimension & fact CSVs
│   └── healthcare.db                 # Ready-to-query SQLite database
├── sql/
│   ├── 01_schema.sql                 # Normalized star-schema DDL + PK/FK + indexes
│   ├── 02_admissions_discharges.sql  # Monthly flow, MoM growth, YoY, payer mix, day-of-week
│   ├── 03_department_analysis.sql    # Exact bed occupancy, SLA gaps, ROW_NUMBER diagnoses, doctors
│   ├── 04_readmission_insights.sql   # LAG() verification, AMA risk, cost impact, repeat patients
│   └── verified_outputs.md           # Actual executed results from all 18 SQL queries
├── python/
│   ├── requirements.txt
│   ├── 01_data_cleaning.py           # Pandas & NumPy ETL pipeline
│   ├── 02_eda_analysis.py            # Statistical EDA & PNG chart generation
│   ├── 03_generate_excel_report.py   # Automated multi-sheet .xlsx builder (formulas + charts)
│   └── Healthcare_EDA_Notebook.ipynb # Portfolio-ready Jupyter Notebook
├── powerbi/
│   ├── dax_measures.dax              # 18+ DAX measures (Time Intelligence, Exact Bed Occupancy, SLA)
│   ├── power_query_m_steps.m         # Power Query M cleaning steps
│   └── POWERBI_BUILD_GUIDE.md        # Star-schema diagram & 3-page report blueprint
├── excel/
│   ├── department_kpi_summary.csv    # Excel-ready department scorecard
│   ├── monthly_trends.csv            # Excel-ready 24-month trend table
│   ├── readmission_by_cohort.csv     # Excel-ready Dept × Age Group cohort matrix
│   └── EXCEL_WORKBOOK_GUIDE.md       # XLOOKUP, SUMIFS, PivotTables & heatmap guide
├── scripts/
│   ├── generate_dataset.mjs          # Deterministic dataset & SQLite DB generator
│   └── verify_sql.mjs                # Automated runner verifying all 18 SQL queries
└── docs/
    └── RESUME_AND_GITHUB_GUIDE.md    # ATS resume bullets, GitHub upload steps, interview Q&A
```

---

## How to Run Locally

### 1. Open the Interactive Dashboard (Zero Setup!)
Double-click **`index.html`** in File Explorer (works 100% offline!).
- Use the slicers (`Year`, `Department`, `Admission Type`, `Insurance`, `Gender`, `Chronic Condition`).
- Click any bar in **Department Volume & Bed Occupancy** to cross-filter the entire dashboard.
- Switch between **Operations Overview**, **Quality & Readmissions**, and **Patient Encounters**.
- Export filtered rows anytime with **Export CSV**.

### 2. Run / Verify SQL Queries
All 18 queries in `sql/` have already been executed against `data/healthcare.db` — inspect results in [`sql/verified_outputs.md`](sql/verified_outputs.md) or re-run with Node.js (v22+):
```bash
node scripts/verify_sql.mjs
```
Or open `data/healthcare.db` in **DB Browser for SQLite**, **DBeaver**, or **VS Code SQLite Viewer**.

### 3. Run Python Pipeline, EDA & Automated Excel Builder
```bash
pip install -r python/requirements.txt
python python/01_data_cleaning.py
python python/02_eda_analysis.py
python python/03_generate_excel_report.py
jupyter notebook python/Healthcare_EDA_Notebook.ipynb
```

### 4. Build in Power BI Desktop
Follow [`powerbi/POWERBI_BUILD_GUIDE.md`](powerbi/POWERBI_BUILD_GUIDE.md) to import `data/processed/*.csv`, configure relationships, and paste measures from [`powerbi/dax_measures.dax`](powerbi/dax_measures.dax).

---

## Tech Stack
- **SQL:** SQLite / ANSI SQL (Joins, CTEs, Subqueries, `LAG()`, `ROW_NUMBER()`, Date Overlap Bed-Days)
- **Python:** Pandas, NumPy, Matplotlib, Seaborn, openpyxl, Jupyter
- **BI & Spreadsheets:** Power BI (Star Schema, DAX, Power Query M), Advanced Excel (`XLOOKUP`, `SUMIFS`, `SUMPRODUCT`, PivotTables, Conditional Formatting)
- **Web Dashboard:** HTML5, CSS3, Vanilla JS (Zero-dependency interactive SVG visualizations + GitHub Pages ready)

## Data Privacy Note
All patient names, encounters, billing figures, and clinical records are **100% synthetically generated** using a deterministic seed for reproducible analytics demonstrations. No real patient health information (PHI) is used.


Retry GitHub Pages deployment
