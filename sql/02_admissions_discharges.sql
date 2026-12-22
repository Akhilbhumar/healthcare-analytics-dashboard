-- =============================================================================
-- 02_admissions_discharges.sql
-- Admissions, Discharges, Net Patient Flow, Trends & Revenue Analysis
-- Techniques: Aggregates, CTEs, CASE expressions, Window Functions, Joins
-- =============================================================================

-- Q1: Executive KPI Snapshot (Hospital-wide summary)
SELECT
    COUNT(*)                                                        AS total_admissions,
    SUM(is_discharged_in_period)                                    AS total_discharges,
    COUNT(DISTINCT patient_id)                                      AS unique_patients,
    ROUND(AVG(waiting_time_minutes), 1)                             AS avg_waiting_time_min,
    ROUND(AVG(length_of_stay_days), 2)                              AS avg_los_days,
    ROUND(100.0 * SUM(readmitted_30d) / COUNT(*), 2)                AS readmission_rate_pct,
    ROUND(AVG(patient_satisfaction), 2)                             AS avg_satisfaction,
    ROUND(SUM(total_cost_usd), 2)                                   AS total_revenue_usd,
    ROUND(AVG(total_cost_usd), 2)                                   AS avg_cost_per_admission_usd
FROM admissions;

-- Q2: Monthly Admissions vs. Discharges & Net Patient Flow with MoM Growth
WITH monthly_admits AS (
    SELECT
        SUBSTR(admission_date, 1, 7) AS month,
        COUNT(*)                     AS admissions,
        ROUND(SUM(total_cost_usd), 0) AS revenue_usd,
        ROUND(AVG(waiting_time_minutes), 1) AS avg_wait_min,
        SUM(readmitted_30d)          AS readmissions_30d
    FROM admissions
    GROUP BY SUBSTR(admission_date, 1, 7)
),
monthly_discharges AS (
    SELECT
        SUBSTR(discharge_date, 1, 7) AS month,
        COUNT(*)                     AS discharges
    FROM admissions
    WHERE discharge_date <= '2025-12-31'
    GROUP BY SUBSTR(discharge_date, 1, 7)
)
SELECT
    a.month,
    a.admissions,
    COALESCE(d.discharges, 0)                                       AS discharges,
    a.admissions - COALESCE(d.discharges, 0)                        AS net_patient_flow,
    LAG(a.admissions) OVER (ORDER BY a.month)                       AS prev_month_admissions,
    ROUND(
        100.0 * (a.admissions - LAG(a.admissions) OVER (ORDER BY a.month))
        / NULLIF(LAG(a.admissions) OVER (ORDER BY a.month), 0),
        1
    )                                                               AS mom_growth_pct,
    a.avg_wait_min,
    ROUND(100.0 * a.readmissions_30d / a.admissions, 2)             AS readmission_rate_pct,
    a.revenue_usd
FROM monthly_admits a
LEFT JOIN monthly_discharges d ON d.month = a.month
ORDER BY a.month;

-- Q3: Year-over-Year (2024 vs 2025) Operational Comparison
SELECT
    SUBSTR(admission_date, 1, 4)                                    AS year,
    COUNT(*)                                                        AS admissions,
    SUM(is_discharged_in_period)                                    AS discharges,
    ROUND(AVG(length_of_stay_days), 2)                              AS avg_los_days,
    ROUND(AVG(waiting_time_minutes), 1)                             AS avg_wait_min,
    ROUND(100.0 * SUM(readmitted_30d) / COUNT(*), 2)                AS readmission_rate_pct,
    ROUND(SUM(total_cost_usd), 0)                                   AS total_revenue_usd,
    ROUND(AVG(patient_satisfaction), 2)                             AS avg_satisfaction
FROM admissions
GROUP BY SUBSTR(admission_date, 1, 4)
ORDER BY year;

-- Q4: Admission Type Breakdown & Outcome Mix
SELECT
    admission_type,
    COUNT(*)                                                        AS admissions,
    ROUND(100.0 * COUNT(*) / (SELECT COUNT(*) FROM admissions), 1)  AS pct_share,
    ROUND(AVG(waiting_time_minutes), 1)                             AS avg_wait_min,
    ROUND(AVG(length_of_stay_days), 2)                              AS avg_los_days,
    ROUND(AVG(total_cost_usd), 0)                                   AS avg_cost_usd,
    ROUND(100.0 * SUM(CASE WHEN discharge_outcome = 'Recovered' THEN 1 ELSE 0 END) / COUNT(*), 1) AS recovered_pct,
    ROUND(100.0 * SUM(CASE WHEN discharge_outcome = 'AMA' THEN 1 ELSE 0 END) / COUNT(*), 1)       AS ama_pct,
    ROUND(100.0 * SUM(readmitted_30d) / COUNT(*), 2)                AS readmission_rate_pct
FROM admissions
GROUP BY admission_type
ORDER BY admissions DESC;

-- Q5: Insurance Payer Mix & Revenue Contribution
SELECT
    p.insurance_type,
    COUNT(a.admission_id)                                           AS admissions,
    ROUND(100.0 * COUNT(a.admission_id) / (SELECT COUNT(*) FROM admissions), 1) AS volume_share_pct,
    ROUND(SUM(a.total_cost_usd), 0)                                 AS total_billed_usd,
    ROUND(100.0 * SUM(a.total_cost_usd) / (SELECT SUM(total_cost_usd) FROM admissions), 1) AS revenue_share_pct,
    ROUND(AVG(a.total_cost_usd), 0)                                 AS avg_claim_usd,
    ROUND(AVG(a.length_of_stay_days), 2)                            AS avg_los_days
FROM admissions a
INNER JOIN patients p ON p.patient_id = a.patient_id
GROUP BY p.insurance_type
ORDER BY total_billed_usd DESC;

-- Q6: Day-of-Week Pattern (Weekday vs Weekend Demand)
SELECT
    CASE CAST(STRFTIME('%w', admission_date) AS INTEGER)
        WHEN 0 THEN 'Sunday'
        WHEN 1 THEN 'Monday'
        WHEN 2 THEN 'Tuesday'
        WHEN 3 THEN 'Wednesday'
        WHEN 4 THEN 'Thursday'
        WHEN 5 THEN 'Friday'
        WHEN 6 THEN 'Saturday'
    END                                                             AS day_of_week,
    COUNT(*)                                                        AS total_admissions,
    SUM(CASE WHEN admission_type = 'Emergency' THEN 1 ELSE 0 END)   AS emergency_admissions,
    ROUND(AVG(waiting_time_minutes), 1)                             AS avg_wait_min,
    ROUND(AVG(patient_satisfaction), 2)                             AS avg_satisfaction
FROM admissions
GROUP BY CAST(STRFTIME('%w', admission_date) AS INTEGER)
ORDER BY CAST(STRFTIME('%w', admission_date) AS INTEGER);
