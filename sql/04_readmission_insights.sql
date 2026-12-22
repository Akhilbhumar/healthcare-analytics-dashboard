-- =============================================================================
-- 04_readmission_insights.sql
-- 30-Day Readmission Detection, Risk Stratification & High-Cost Patient Cohorts
-- Techniques: LAG() Window Function, Self-Subqueries, CTEs, Risk Bucketing
-- =============================================================================

-- Q1: Independently Verify 30-Day Readmissions Using LAG() Window Function
WITH sequenced_stays AS (
    SELECT
        admission_id,
        patient_id,
        department_id,
        admission_date,
        discharge_date,
        readmitted_30d,
        LAG(discharge_date) OVER (
            PARTITION BY patient_id
            ORDER BY admission_date, admission_id
        ) AS prev_discharge_date
    FROM admissions
),
flagged AS (
    SELECT
        *,
        CAST(JULIANDAY(admission_date) - JULIANDAY(prev_discharge_date) AS INTEGER) AS computed_gap_days,
        CASE
            WHEN prev_discharge_date IS NOT NULL
                 AND (JULIANDAY(admission_date) - JULIANDAY(prev_discharge_date)) <= 30
            THEN 1 ELSE 0
        END AS sql_readmit_flag
    FROM sequenced_stays
)
SELECT
    COUNT(*)                                                        AS total_admissions,
    SUM(sql_readmit_flag)                                           AS sql_detected_readmissions,
    SUM(readmitted_30d)                                             AS stored_readmission_flag,
    SUM(CASE WHEN sql_readmit_flag <> readmitted_30d THEN 1 ELSE 0 END) AS mismatch_count,
    ROUND(AVG(CASE WHEN sql_readmit_flag = 1 THEN computed_gap_days END), 1) AS avg_days_to_readmit
FROM flagged;

-- Q2: Readmission Rate by Age Group & Chronic Condition
SELECT
    CASE
        WHEN p.age <= 17 THEN '0-17 (Pediatric)'
        WHEN p.age <= 39 THEN '18-39 (Young Adult)'
        WHEN p.age <= 59 THEN '40-59 (Middle Age)'
        WHEN p.age <= 74 THEN '60-74 (Senior)'
        ELSE '75+ (Elderly)'
    END                                                             AS age_group,
    p.chronic_condition,
    COUNT(a.admission_id)                                           AS admissions,
    SUM(a.readmitted_30d)                                           AS readmissions_30d,
    ROUND(100.0 * SUM(a.readmitted_30d) / COUNT(*), 2)              AS readmission_rate_pct,
    ROUND(AVG(a.length_of_stay_days), 2)                            AS avg_los_days,
    ROUND(AVG(a.total_cost_usd), 0)                                 AS avg_cost_usd
FROM admissions a
INNER JOIN patients p ON p.patient_id = a.patient_id
GROUP BY age_group, p.chronic_condition
ORDER BY age_group, p.chronic_condition DESC;

-- Q3: Readmission Rate by Prior Discharge Outcome (Does AMA drive readmissions?)
WITH with_prev_outcome AS (
    SELECT
        a.admission_id,
        a.patient_id,
        a.readmitted_30d,
        LAG(a.discharge_outcome) OVER (
            PARTITION BY a.patient_id
            ORDER BY a.admission_date
        ) AS prior_outcome
    FROM admissions a
)
SELECT
    prior_outcome,
    COUNT(*)                                                        AS subsequent_admissions,
    SUM(readmitted_30d)                                             AS readmitted_within_30d,
    ROUND(100.0 * SUM(readmitted_30d) / COUNT(*), 2)                AS readmit_30d_rate_pct
FROM with_prev_outcome
WHERE prior_outcome IS NOT NULL
GROUP BY prior_outcome
ORDER BY readmit_30d_rate_pct DESC;

-- Q4: High-Risk Diagnoses Exceeding Hospital Average Readmission Rate (Subquery)
SELECT
    a.diagnosis,
    d.department_name,
    COUNT(*)                                                        AS cases,
    SUM(a.readmitted_30d)                                           AS readmissions_30d,
    ROUND(100.0 * SUM(a.readmitted_30d) / COUNT(*), 2)              AS readmission_rate_pct,
    ROUND(AVG(a.total_cost_usd), 0)                                 AS avg_cost_usd
FROM admissions a
INNER JOIN departments d ON d.department_id = a.department_id
GROUP BY a.diagnosis, d.department_name
HAVING COUNT(*) >= 80
   AND (1.0 * SUM(a.readmitted_30d) / COUNT(*)) > (SELECT 1.0 * SUM(readmitted_30d) / COUNT(*) FROM admissions)
ORDER BY readmission_rate_pct DESC
LIMIT 12;

-- Q5: Financial Impact of 30-Day Readmissions by Department
SELECT
    d.department_name,
    SUM(a.readmitted_30d)                                           AS readmission_cases,
    ROUND(SUM(CASE WHEN a.readmitted_30d = 1 THEN a.total_cost_usd ELSE 0 END), 0) AS readmission_cost_usd,
    ROUND(SUM(a.total_cost_usd), 0)                                 AS total_dept_cost_usd,
    ROUND(
        100.0 * SUM(CASE WHEN a.readmitted_30d = 1 THEN a.total_cost_usd ELSE 0 END)
        / SUM(a.total_cost_usd),
        1
    )                                                               AS pct_cost_from_readmissions
FROM admissions a
INNER JOIN departments d ON d.department_id = a.department_id
GROUP BY d.department_name
ORDER BY readmission_cost_usd DESC;

-- Q6: Top 10 Repeat Patients (High-Utilizers / Care Management Candidates)
SELECT
    p.patient_id,
    p.patient_name,
    p.age,
    p.chronic_condition,
    p.insurance_type,
    COUNT(a.admission_id)                                           AS total_visits,
    SUM(a.readmitted_30d)                                           AS visits_within_30d,
    SUM(a.length_of_stay_days)                                      AS total_bed_days,
    ROUND(SUM(a.total_cost_usd), 0)                                 AS cumulative_cost_usd
FROM patients p
INNER JOIN admissions a ON a.patient_id = p.patient_id
GROUP BY p.patient_id, p.patient_name, p.age, p.chronic_condition, p.insurance_type
HAVING COUNT(a.admission_id) >= 4
ORDER BY total_visits DESC, cumulative_cost_usd DESC
LIMIT 10;
