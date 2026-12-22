# Resume Bullets, GitHub Upload & Interview Guide

Everything you need to showcase **Healthcare Data Analytics & Patient Insights Dashboard** on your resume, LinkedIn, and GitHub — with a live hosted dashboard link.

---

## 1. Resume-Ready Project Entry (Copy & Paste)

### Option A — Concise (Best for 1-Page Fresher / Analyst Resume)
> **Healthcare Data Analytics & Patient Insights Dashboard** | *SQL, Python (Pandas, NumPy), Power BI, Excel* | [GitHub](https://github.com/YOUR_USERNAME/healthcare-analytics-dashboard) · [Live Demo](https://YOUR_USERNAME.github.io/healthcare-analytics-dashboard/)
> - Engineered an end-to-end analytics pipeline over **7,049 patient admissions** across **8 departments (57 beds)**, removing 115 duplicates, resolving invalid wait times, and imputing missing clinical metrics with **Pandas & NumPy**.
> - Authored **18 SQL queries** using multi-table joins, CTEs, subqueries, and window functions (`LAG()`, `ROW_NUMBER()`) to compute exact bed-day occupancy (**76.96%**), net patient flow, and **15.99%** 30-day readmissions (**0** validation mismatches).
> - Built an interactive **Power BI–style dashboard** (DAX + GitHub Pages web app) and Excel scorecard tracking wait-time SLA (**55.2% met**), uncovering an **Emergency bottleneck (42.5 min vs 25 min SLA)** and **$10.42M (19.9%)** revenue exposure from 30-day readmissions.

### Option B — Ultra-Short (3 Compact Lines)
> **Healthcare Data Analytics & Patient Insights Dashboard** — *SQL, Python, Pandas, NumPy, Power BI, Excel*
> - Analyzed **7,049 admission records** (8 departments, $52.39M billed) using SQL joins, CTEs, subqueries, and `LAG()` window functions plus Pandas/NumPy data cleaning.
> - Delivered interactive KPI dashboards tracking admissions, discharges, **77.0% bed occupancy**, **30.5 min avg wait**, and **16.0% 30-day readmissions**, identifying **Oncology (28.1%)** and **AMA discharges (40.9%)** as top readmission risks.

> **Tip:** Replace `YOUR_USERNAME` with your real GitHub username **only after** you create and push the repository!

---

## 2. Step-by-Step: Upload to GitHub & Get Your Real Live Link

### Step 1 — Create an empty repository on GitHub
1. Go to [https://github.com/new](https://github.com/new).
2. **Repository name:** `healthcare-analytics-dashboard`
3. **Description:** `End-to-end healthcare analytics solution (SQL, Python, Power BI DAX, Advanced Excel & interactive dashboard)`
4. Visibility: **Public** *(required for free GitHub Pages hosting)*.
5. **Do NOT** check "Add a README file", ".gitignore", or "License" (they are already created locally!).
6. Click **Create repository**.

### Step 2 — Push this project from your terminal
Open **PowerShell** or **Command Prompt** inside the project folder:
```powershell
cd C:\Users\Akhilesh\.gemini\antigravity\scratch\healthcare-analytics-dashboard

git status
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/healthcare-analytics-dashboard.git
git push -u origin main
```
*(If prompted to sign in, use the GitHub browser sign-in popup or a Personal Access Token.)*

### Step 3 — Turn on GitHub Pages (Get Your Free Live Dashboard URL!)
1. On your GitHub repository page, click **Settings** → **Pages** (left sidebar).
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Under **Branch**, select **`main`** and folder **`/ (root)`**, then click **Save**.
4. Wait ~1–2 minutes and refresh the page. GitHub will display your live link:
   - **GitHub Repo Link:** `https://github.com/YOUR_USERNAME/healthcare-analytics-dashboard`
   - **Live Interactive Dashboard Link:** `https://YOUR_USERNAME.github.io/healthcare-analytics-dashboard/`

### Step 4 — Update the README link & add screenshots (Optional Bonus)
- Open `README.md`, replace `<your-github-username>` with your real username, then:
  ```powershell
  git add README.md
  git commit -m "docs: add live GitHub Pages dashboard link"
  git push
  ```
- Optional: Take a screenshot of `index.html`, save it as `docs/dashboard_preview.png`, and embed `![Dashboard Preview](docs/dashboard_preview.png)` right under the title in `README.md`!

---

## 3. How to Explain This Project in an Interview (Cheat Sheet)

### 30-Second Elevator Pitch
> "I built an end-to-end healthcare analytics project covering 7,049 admission encounters across 8 departments and 57 staffed beds over 2024–2025. I started with messy raw CSVs containing duplicates, casing mismatches, missing costs, and negative wait times, cleaned them with Pandas and NumPy, modeled them as a star schema in SQLite, wrote 18 analytical SQL queries including `LAG()` window functions to verify 30-day readmissions, and built both a Power BI DAX blueprint and a live interactive dashboard hosted on GitHub Pages. My analysis flagged an Emergency SLA bottleneck (42.5 min vs 25 min target) and showed that 16% 30-day readmissions account for nearly 20% ($10.42M) of total hospital revenue."

### Top 5 Interview Questions & Strong Answers

1. **How did you calculate Bed Occupancy accurately?**
   > "Instead of naively summing `length_of_stay_days` by admission month (which misattributes stays crossing month/year boundaries), I calculated exact date overlap between `[admission_date, discharge_date)` and the reporting period `[period_start, period_end)` divided by `bed_capacity × days_in_period`. That gave 76.96% hospital-wide occupancy (32,069 / 41,667 bed-days)."

2. **How did you identify 30-day readmissions in SQL?**
   > "I used `LAG(discharge_date) OVER (PARTITION BY patient_id ORDER BY admission_date, admission_id)` to fetch each patient's prior discharge date and flagged encounters where `JULIANDAY(admission_date) - JULIANDAY(prev_discharge_date) <= 30`. I also cross-checked it against the Python Pandas `groupby().shift(1)` pipeline and confirmed **0 mismatches** across all 7,049 rows."

3. **What data quality issues did you fix during cleaning?**
   > "The raw dataset had 115 duplicate admission rows, 40 duplicate patients, inconsistent whitespace/casing (`'MALE'`, `'f '`, `'emergency '`), missing insurance types, missing billing totals, missing satisfaction scores, and negative waiting times. I deduplicated on primary keys, normalized strings, nulled negative waits, and imputed numeric gaps using department- or department+severity-level medians."

4. **What was your most actionable business recommendation?**
   > "Two priorities stood out: first, adding fast-track triage staffing in **Emergency** on weekends and during winter surge months (Nov–Feb), where average waits hit 45.9 min against a 25 min SLA; second, introducing structured post-discharge follow-up calls for **Oncology, Cardiology, Neurology, and AMA discharges** (40.94% 30-day readmission rate) to cut the $10.42M annual readmission cost exposure."

5. **Why did you use a Star Schema in Power BI?**
   > "Separating the `admissions` fact table from `departments`, `doctors`, `patients`, and `dim_date` dimension tables avoids redundant columns, keeps DAX filters fast and unambiguous, and allows active/inactive relationships (`USERELATIONSHIP`) so I can analyze both admission dates and discharge dates on the same calendar."

---

## 4. LinkedIn Post Template (Optional)
> Built an end-to-end **Healthcare Data Analytics & Patient Insights Dashboard** analyzing 7,049 hospital encounters across 8 departments!
>
> Key highlights:
> - **SQL:** 18 verified queries (joins, CTEs, subqueries, `LAG()`, `ROW_NUMBER()`)
> - **Python:** Pandas & NumPy cleaning + EDA pipeline
> - **Power BI & Excel:** Star-schema DAX library, Power Query M, formula-linked KPI workbook
> - **Key Insight:** 30-day readmissions (16.0%) drive **19.9% ($10.42M)** of total billing — and AMA prior discharges carry a **40.9%** readmission risk!
>
> Live interactive dashboard: `https://YOUR_USERNAME.github.io/healthcare-analytics-dashboard/`
> GitHub repo: `https://github.com/YOUR_USERNAME/healthcare-analytics-dashboard`
>
> #DataAnalytics #SQL #Python #PowerBI #HealthcareAnalytics #Excel #PortfolioProject
