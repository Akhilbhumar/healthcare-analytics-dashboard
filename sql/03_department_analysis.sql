-- =============================================================================
-- 03_department_analysis.sql
-- Department-wise Patient Volume, Bed Occupancy, Wait-Time SLA & Physician Load
-- Techniques: Multi-table Joins, Subqueries, Window Ranking, Date Overlap Math
-- =============================================================================

-- Q1: Department Operational Scorecard (Volume, Bed Occupancy, SLA, Readmissions)
WITH dept_bed_days AS (
    SELECT
        a.department_id,
        SUM(
            MAX(
                0,
                JULIANDAY(MIN(a.discharge_date, '2026-01-01'))
                - JULIANDAY(MAX(a.admission_date, '2024-01-01'))
            )
        ) AS occupied_bed_days
    FROM admissions a
    GROUP BY a.department_id
)
SELECT
    d.department_name,
    d.bed_capacity,
    COUNT(a.admission_id)                                           AS admissions,
    SUM(a.is_discharged_in_period)                                  AS discharges,
    CAST(ROUND(b.occupied_bed_days, 0) AS INTEGER)                  AS occupied_bed_days,
    d.bed_capacity * 731                                            AS available_bed_days,
    ROUND(100.0 * b.occupied_bed_days / (d.bed_capacity * 731), 2)  AS bed_occupancy_pct,
    ROUND(AVG(a.waiting_time_minutes), 1)                           AS avg_wait_min,
    d.sla_wait_minutes                                              AS sla_target_min,
    ROUND(100.0 * SUM(CASE WHEN a.waiting_time_minutes <= d.sla_wait_minutes THEN 1 ELSE 0 END) / COUNT(*), 1) AS sla_compliance_pct,
    ROUND(AVG(a.length_of_stay_days), 2)                            AS avg_los_days,
    ROUND(100.0 * SUM(a.readmitted_30d) / COUNT(*), 2)              AS readmission_rate_pct,
    ROUND(AVG(a.patient_satisfaction), 2)                           AS avg_satisfaction,
    ROUND(SUM(a.total_cost_usd), 0)                                 AS total_revenue_usd
FROM departments d
INNER JOIN admissions a ON a.department_id = d.department_id
INNER JOIN dept_bed_days b ON b.department_id = d.department_id
GROUP BY d.department_id, d.department_name, d.bed_capacity, d.sla_wait_minutes, b.occupied_bed_days
ORDER BY admissions DESC;

-- Q2: Departments with Above-Average Waiting Times (Correlated/Scalar Subquery)
SELECT
    d.department_name,
    ROUND(AVG(a.waiting_time_minutes), 1)                           AS dept_avg_wait_min,
    (SELECT ROUND(AVG(waiting_time_minutes), 1) FROM admissions)    AS hospital_avg_wait_min,
    ROUND(
        AVG(a.waiting_time_minutes) - (SELECT AVG(waiting_time_minutes) FROM admissions),
        1
    )                                                               AS variance_vs_hospital_min,
    d.sla_wait_minutes                                              AS sla_target_min
FROM departments d
INNER JOIN admissions a ON a.department_id = d.department_id
GROUP BY d.department_id, d.department_name, d.sla_wait_minutes
HAVING AVG(a.waiting_time_minutes) > (SELECT AVG(waiting_time_minutes) FROM admissions)
ORDER BY dept_avg_wait_min DESC;

-- Q3: Top 3 Diagnoses per Department (Window Function: ROW_NUMBER)
WITH diagnosis_counts AS (
    SELECT
        d.department_name,
        a.diagnosis,
        COUNT(*) AS case_count,
        ROUND(AVG(a.length_of_stay_days), 2) AS avg_los_days,
        ROUND(AVG(a.total_cost_usd), 0) AS avg_cost_usd,
        ROW_NUMBER() OVER (
            PARTITION BY d.department_name
            ORDER BY COUNT(*) DESC
        ) AS rn
    FROM admissions a
    INNER JOIN departments d ON d.department_id = a.department_id
    GROUP BY d.department_name, a.diagnosis
)
SELECT
    department_name,
    rn AS rank_in_dept,
    diagnosis,
    case_count,
    avg_los_days,
    avg_cost_usd
FROM diagnosis_counts
WHERE rn <= 3
ORDER BY department_name, rn;

-- Q4: Top 10 Highest-Volume Physicians & Quality Metrics
SELECT
    doc.doctor_name,
    d.department_name,
    doc.specialty,
    doc.shift,
    COUNT(a.admission_id)                                           AS patients_managed,
    ROUND(AVG(a.length_of_stay_days), 2)                            AS avg_los_days,
    ROUND(100.0 * SUM(a.readmitted_30d) / COUNT(*), 2)              AS readmission_rate_pct,
    ROUND(AVG(a.patient_satisfaction), 2)                           AS avg_satisfaction,
    ROUND(SUM(a.total_cost_usd), 0)                                 AS revenue_generated_usd
FROM doctors doc
INNER JOIN departments d ON d.department_id = doc.department_id
INNER JOIN admissions a ON a.doctor_id = doc.doctor_id
GROUP BY doc.doctor_id, doc.doctor_name, d.department_name, doc.specialty, doc.shift
ORDER BY patients_managed DESC
LIMIT 10;

-- Q5: Treatment Category Volume, Cost & Average Stay
SELECT
    treatment_category,
    COUNT(*)                                                        AS cases,
    ROUND(AVG(length_of_stay_days), 2)                              AS avg_los_days,
    ROUND(AVG(total_cost_usd), 0)                                   AS avg_cost_usd,
    ROUND(SUM(total_cost_usd), 0)                                   AS total_cost_usd,
    ROUND(100.0 * SUM(readmitted_30d) / COUNT(*), 2)                AS readmission_rate_pct
FROM admissions
GROUP BY treatment_category
ORDER BY total_cost_usd DESC;

-- Q6: Seasonal Capacity Pressure — Winter (Nov-Feb) vs Non-Winter by Department
SELECT
    d.department_name,
    SUM(CASE WHEN SUBSTR(a.admission_date, 6, 2) IN ('11','12','01','02') THEN 1 ELSE 0 END) AS winter_admissions,
    SUM(CASE WHEN SUBSTR(a.admission_date, 6, 2) NOT IN ('11','12','01','02') THEN 1 ELSE 0 END) AS other_admissions,
    ROUND(AVG(CASE WHEN SUBSTR(a.admission_date, 6, 2) IN ('11','12','01','02') THEN a.waiting_time_minutes END), 1) AS winter_avg_wait,
    ROUND(AVG(CASE WHEN SUBSTR(a.admission_date, 6, 2) NOT IN ('11','12','01','02') THEN a.waiting_time_minutes END), 1) AS other_avg_wait
FROM departments d
INNER JOIN admissions a ON a.department_id = d.department_id
GROUP BY d.department_name
ORDER BY (winter_avg_wait - other_avg_wait) DESC;
