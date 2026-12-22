# Verified SQL Query Outputs

Executed directly against [`data/healthcare.db`](../data/healthcare.db) using SQLite.

## `02_admissions_discharges.sql`

### Q1: Executive KPI Snapshot (Hospital-wide summary)

| total_admissions | total_discharges | unique_patients | avg_waiting_time_min | avg_los_days | readmission_rate_pct | avg_satisfaction | total_revenue_usd | avg_cost_per_admission_usd |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 7049 | 6999 | 3230 | 30.5 | 4.56 | 15.99 | 3.94 | 52393011 | 7432.69 |

### Q2: Monthly Admissions vs. Discharges & Net Patient Flow with MoM Growth

| month | admissions | discharges | net_patient_flow | prev_month_admissions | mom_growth_pct | avg_wait_min | readmission_rate_pct | revenue_usd |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2024-01 | 285 | 241 | 44 | NULL | NULL | 33.7 | 7.72 | 2199344 |
| 2024-02 | 280 | 282 | -2 | 285 | -1.8 | 32.6 | 16.79 | 1982748 |
| 2024-03 | 309 | 300 | 9 | 280 | 10.4 | 29 | 16.83 | 2368531 |
| 2024-04 | 268 | 274 | -6 | 309 | -13.3 | 30.5 | 17.54 | 2032972 |
| 2024-05 | 275 | 282 | -7 | 268 | 2.6 | 28.9 | 11.27 | 1997389 |
| 2024-06 | 261 | 260 | 1 | 275 | -5.1 | 29.5 | 18.77 | 1959503 |
| 2024-07 | 269 | 270 | -1 | 261 | 3.1 | 28.7 | 15.61 | 1850989 |
| 2024-08 | 276 | 271 | 5 | 269 | 2.6 | 29.1 | 17.03 | 2153644 |
| 2024-09 | 250 | 248 | 2 | 276 | -9.4 | 26.2 | 18.8 | 1964851 |
| 2024-10 | 261 | 278 | -17 | 250 | 4.4 | 28.3 | 16.09 | 1890856 |
| 2024-11 | 330 | 306 | 24 | 261 | 26.4 | 32.8 | 18.18 | 2423768 |
| 2024-12 | 337 | 335 | 2 | 330 | 2.1 | 31 | 16.32 | 2457189 |

_Showing first 12 of 24 rows._

### Q3: Year-over-Year (2024 vs 2025) Operational Comparison

| year | admissions | discharges | avg_los_days | avg_wait_min | readmission_rate_pct | total_revenue_usd | avg_satisfaction |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2024 | 3401 | 3401 | 4.56 | 30.1 | 15.91 | 25281784 | 3.95 |
| 2025 | 3648 | 3598 | 4.57 | 30.8 | 16.06 | 27111227 | 3.93 |

### Q4: Admission Type Breakdown & Outcome Mix

| admission_type | admissions | pct_share | avg_wait_min | avg_los_days | avg_cost_usd | recovered_pct | ama_pct | readmission_rate_pct |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Emergency | 3312 | 47 | 32.8 | 4.53 | 7335 | 64.2 | 3.6 | 16.91 |
| Elective | 1741 | 24.7 | 26.5 | 4.69 | 7883 | 64.2 | 3.9 | 12.98 |
| Urgent | 1622 | 23 | 29.7 | 4.27 | 6587 | 64.1 | 3.5 | 19.36 |
| Transfer | 374 | 5.3 | 31.2 | 5.57 | 9866 | 68.4 | 1.9 | 7.22 |

### Q5: Insurance Payer Mix & Revenue Contribution

| insurance_type | admissions | volume_share_pct | total_billed_usd | revenue_share_pct | avg_claim_usd | avg_los_days |
| --- | --- | --- | --- | --- | --- | --- |
| Medicare | 2644 | 37.5 | 24270723 | 46.3 | 9180 | 5.16 |
| Private Insurance | 2242 | 31.8 | 14514831 | 27.7 | 6474 | 4.25 |
| Medicaid | 1060 | 15 | 6366744 | 12.2 | 6006 | 4.03 |
| Corporate Plan | 702 | 10 | 4549608 | 8.7 | 6481 | 4.28 |
| Self-Pay | 401 | 5.7 | 2691105 | 5.1 | 6711 | 4.28 |

### Q6: Day-of-Week Pattern (Weekday vs Weekend Demand)

| day_of_week | total_admissions | emergency_admissions | avg_wait_min | avg_satisfaction |
| --- | --- | --- | --- | --- |
| Sunday | 903 | 433 | 32.4 | 3.89 |
| Monday | 1009 | 475 | 29.2 | 3.97 |
| Tuesday | 1089 | 498 | 29.1 | 3.97 |
| Wednesday | 984 | 447 | 30.8 | 3.93 |
| Thursday | 1025 | 474 | 30.1 | 3.97 |
| Friday | 1055 | 484 | 29.4 | 3.98 |
| Saturday | 984 | 501 | 32.7 | 3.85 |

## `03_department_analysis.sql`

### Q1: Department Operational Scorecard (Volume, Bed Occupancy, SLA, Readmissions)

| department_name | bed_capacity | admissions | discharges | occupied_bed_days | available_bed_days | bed_occupancy_pct | avg_wait_min | sla_target_min | sla_compliance_pct | avg_los_days | readmission_rate_pct | avg_satisfaction | total_revenue_usd |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Emergency | 9 | 1600 | 1591 | 5508 | 6579 | 83.72 | 42.5 | 25 | 18.1 | 3.45 | 17.75 | 3.52 | 8520921 |
| General Medicine | 12 | 1424 | 1410 | 6911 | 8772 | 78.78 | 29.4 | 35 | 66.6 | 4.86 | 14.4 | 4.08 | 7059716 |
| Cardiology | 9 | 886 | 880 | 5510 | 6579 | 83.75 | 27 | 30 | 60.7 | 6.24 | 22.12 | 4.04 | 12062845 |
| Pediatrics | 5 | 757 | 755 | 2453 | 3655 | 67.11 | 22.1 | 25 | 64.3 | 3.24 | 11.49 | 4.08 | 2448199 |
| Orthopedics | 7 | 717 | 712 | 3854 | 5117 | 75.32 | 37.4 | 40 | 57.9 | 5.39 | 11.85 | 4 | 7390393 |
| Maternity | 4 | 707 | 703 | 1895 | 2924 | 64.81 | 15.6 | 20 | 80.1 | 2.69 | 8.77 | 4.11 | 2560089 |
| Neurology | 6 | 528 | 525 | 3458 | 4386 | 78.84 | 31.7 | 35 | 59.5 | 6.58 | 20.27 | 4.02 | 6455279 |
| Oncology | 5 | 430 | 423 | 2480 | 3655 | 67.85 | 22.5 | 30 | 77.9 | 5.81 | 23.49 | 4.13 | 5895569 |

### Q2: Departments with Above-Average Waiting Times (Correlated/Scalar Subquery)

| department_name | dept_avg_wait_min | hospital_avg_wait_min | variance_vs_hospital_min | sla_target_min |
| --- | --- | --- | --- | --- |
| Emergency | 42.5 | 30.5 | 12 | 25 |
| Orthopedics | 37.4 | 30.5 | 7 | 40 |
| Neurology | 31.7 | 30.5 | 1.3 | 35 |

### Q3: Top 3 Diagnoses per Department (Window Function: ROW_NUMBER)

| department_name | rank_in_dept | diagnosis | case_count | avg_los_days | avg_cost_usd |
| --- | --- | --- | --- | --- | --- |
| Cardiology | 1 | Atrial Fibrillation | 189 | 6.14 | 13197 |
| Cardiology | 2 | Congestive Heart Failure | 183 | 6.21 | 13909 |
| Cardiology | 3 | Cardiac Arrhythmia | 178 | 6.37 | 13790 |
| Emergency | 1 | Anaphylaxis | 294 | 3.52 | 5437 |
| Emergency | 2 | Acute Trauma | 271 | 3.53 | 5471 |
| Emergency | 3 | Chest Pain Evaluation | 269 | 3.27 | 4985 |
| General Medicine | 1 | Pneumonia | 254 | 4.93 | 5014 |
| General Medicine | 2 | Urinary Tract Infection | 248 | 4.75 | 4874 |
| General Medicine | 3 | Hypertension Crisis | 238 | 4.96 | 5056 |
| Maternity | 1 | Gestational Diabetes Care | 164 | 2.64 | 3601 |
| Maternity | 2 | Preterm Labor | 151 | 2.63 | 3562 |
| Maternity | 3 | Pre-Eclampsia Monitoring | 138 | 2.76 | 3794 |

_Showing first 12 of 24 rows._

### Q4: Top 10 Highest-Volume Physicians & Quality Metrics

| doctor_name | department_name | specialty | shift | patients_managed | avg_los_days | readmission_rate_pct | avg_satisfaction | revenue_generated_usd |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Dr. Kavya Iyer | Emergency | Acute Stabilization | Night | 333 | 3.5 | 17.12 | 3.53 | 1814905 |
| Dr. Marcus Vance | Emergency | Emergency Medicine | Day | 330 | 3.44 | 16.06 | 3.53 | 1760812 |
| Dr. Elena Rostova | Emergency | Toxicology | Day | 318 | 3.55 | 17.92 | 3.57 | 1739946 |
| Dr. Noah Bennett | Emergency | Trauma Care | Day | 314 | 3.38 | 19.43 | 3.48 | 1630506 |
| Dr. Daniel Carter | General Medicine | Infectious Disease | Evening | 307 | 4.91 | 14.33 | 4.06 | 1518653 |
| Dr. Ethan Kim | Emergency | Critical Care EM | Evening | 305 | 3.38 | 18.36 | 3.47 | 1574752 |
| Dr. Priya Nair | General Medicine | Internal Medicine | Day | 300 | 4.59 | 15 | 4.06 | 1395761 |
| Dr. Mei Nguyen | General Medicine | Hospitalist | Day | 282 | 5.06 | 13.83 | 4.12 | 1482365 |
| Dr. Lucas Bennett | General Medicine | Geriatric Medicine | Evening | 269 | 4.9 | 14.87 | 4.05 | 1350918 |
| Dr. Lucas Morales | General Medicine | Pulmonary Care | Evening | 266 | 4.88 | 13.91 | 4.1 | 1312019 |

### Q5: Treatment Category Volume, Cost & Average Stay

| treatment_category | cases | avg_los_days | avg_cost_usd | total_cost_usd | readmission_rate_pct |
| --- | --- | --- | --- | --- | --- |
| Medication Management | 932 | 5.13 | 7286 | 6790693 | 17.17 |
| Diagnostic Workup | 897 | 4.42 | 6074 | 5448476 | 17.95 |
| Observation & Monitoring | 921 | 3.93 | 4777 | 4399725 | 15.31 |
| Surgical Procedure | 285 | 5.5 | 13960 | 3978642 | 18.6 |
| Angioplasty / Stent | 222 | 6.05 | 15541 | 3450072 | 25.68 |
| Cardiac Catheterization | 212 | 6.17 | 15774 | 3344060 | 20.75 |
| Telemetry Monitoring | 230 | 6.33 | 11509 | 2646970 | 18.7 |
| IV Therapy & Fluids | 544 | 4.31 | 4381 | 2383441 | 12.87 |
| Critical Care Stabilization | 412 | 3.52 | 5458 | 2248637 | 16.99 |
| Joint Replacement | 172 | 5.51 | 12685 | 2181873 | 9.3 |
| Emergency Procedure | 392 | 3.43 | 5252 | 2058877 | 15.05 |
| Chemotherapy / Infusion | 124 | 5.98 | 14740 | 1827700 | 24.19 |

_Showing first 12 of 23 rows._

### Q6: Seasonal Capacity Pressure — Winter (Nov-Feb) vs Non-Winter by Department

| department_name | winter_admissions | other_admissions | winter_avg_wait | other_avg_wait |
| --- | --- | --- | --- | --- |
| Orthopedics | 264 | 453 | 42 | 34.7 |
| Emergency | 555 | 1045 | 45.9 | 40.7 |
| General Medicine | 523 | 901 | 32.3 | 27.7 |
| Neurology | 171 | 357 | 34.4 | 30.5 |
| Cardiology | 326 | 560 | 29.4 | 25.6 |
| Maternity | 262 | 445 | 17.6 | 14.5 |
| Pediatrics | 319 | 438 | 23.2 | 21.2 |
| Oncology | 140 | 290 | 22.5 | 22.5 |

## `04_readmission_insights.sql`

### Q1: Independently Verify 30-Day Readmissions Using LAG() Window Function

| total_admissions | sql_detected_readmissions | stored_readmission_flag | mismatch_count | avg_days_to_readmit |
| --- | --- | --- | --- | --- |
| 7049 | 1127 | 1127 | 0 | 14.8 |

### Q2: Readmission Rate by Age Group & Chronic Condition

| age_group | chronic_condition | admissions | readmissions_30d | readmission_rate_pct | avg_los_days | avg_cost_usd |
| --- | --- | --- | --- | --- | --- | --- |
| 0-17 (Pediatric) | Yes | 29 | 4 | 13.79 | 3.72 | 4131 |
| 0-17 (Pediatric) | No | 800 | 99 | 12.38 | 3.21 | 3280 |
| 18-39 (Young Adult) | Yes | 276 | 39 | 14.13 | 4.15 | 6252 |
| 18-39 (Young Adult) | No | 1832 | 231 | 12.61 | 3.68 | 5075 |
| 40-59 (Middle Age) | Yes | 452 | 79 | 17.48 | 5.4 | 9856 |
| 40-59 (Middle Age) | No | 1153 | 165 | 14.31 | 4.34 | 6715 |
| 60-74 (Senior) | Yes | 751 | 165 | 21.97 | 5.91 | 11622 |
| 60-74 (Senior) | No | 693 | 128 | 18.47 | 5.19 | 8700 |
| 75+ (Elderly) | Yes | 684 | 146 | 21.35 | 5.96 | 11707 |
| 75+ (Elderly) | No | 379 | 71 | 18.73 | 5.38 | 9671 |

### Q3: Readmission Rate by Prior Discharge Outcome (Does AMA drive readmissions?)

| prior_outcome | subsequent_admissions | readmitted_within_30d | readmit_30d_rate_pct |
| --- | --- | --- | --- |
| AMA | 149 | 61 | 40.94 |
| Recovered | 2509 | 758 | 30.21 |
| Improved | 942 | 284 | 30.15 |
| Transferred | 219 | 24 | 10.96 |

### Q4: High-Risk Diagnoses Exceeding Hospital Average Readmission Rate (Subquery)

| diagnosis | department_name | cases | readmissions_30d | readmission_rate_pct | avg_cost_usd |
| --- | --- | --- | --- | --- | --- |
| Lymphoma Treatment | Oncology | 87 | 24 | 27.59 | 12972 |
| Lung Carcinoma | Oncology | 82 | 21 | 25.61 | 14840 |
| Atrial Fibrillation | Cardiology | 189 | 45 | 23.81 | 13197 |
| Colorectal Cancer | Oncology | 101 | 24 | 23.76 | 13860 |
| Congestive Heart Failure | Cardiology | 183 | 41 | 22.4 | 13909 |
| Migraine Status | Neurology | 125 | 28 | 22.4 | 11319 |
| Leukemia Management | Oncology | 91 | 20 | 21.98 | 13260 |
| Cardiac Arrhythmia | Cardiology | 178 | 39 | 21.91 | 13790 |
| Parkinson Progression | Neurology | 101 | 22 | 21.78 | 12508 |
| Coronary Artery Disease | Cardiology | 176 | 38 | 21.59 | 13797 |
| Ischemic Stroke | Neurology | 113 | 24 | 21.24 | 12711 |
| Chest Pain Evaluation | Emergency | 269 | 56 | 20.82 | 4985 |

### Q5: Financial Impact of 30-Day Readmissions by Department

| department_name | readmission_cases | readmission_cost_usd | total_dept_cost_usd | pct_cost_from_readmissions |
| --- | --- | --- | --- | --- |
| Cardiology | 196 | 3019123 | 12062845 | 25 |
| Oncology | 101 | 1659503 | 5895569 | 28.1 |
| Emergency | 284 | 1620525 | 8520921 | 19 |
| Neurology | 107 | 1453415 | 6455279 | 22.5 |
| General Medicine | 205 | 1147861 | 7059716 | 16.3 |
| Orthopedics | 85 | 989542 | 7390393 | 13.4 |
| Pediatrics | 87 | 298852 | 2448199 | 12.2 |
| Maternity | 62 | 226269 | 2560089 | 8.8 |

### Q6: Top 10 Repeat Patients (High-Utilizers / Care Management Candidates)

| patient_id | patient_name | age | chronic_condition | insurance_type | total_visits | visits_within_30d | total_bed_days | cumulative_cost_usd |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PAT-00739 | Linda Nair | 42 | No | Medicare | 9 | 2 | 38 | 57336 |
| PAT-01701 | Susan Verma | 43 | No | Private Insurance | 9 | 3 | 28 | 44518 |
| PAT-00030 | Ananya Lewis | 14 | No | Medicaid | 9 | 4 | 28 | 33249 |
| PAT-03134 | James Garcia | 72 | Yes | Medicare | 8 | 4 | 48 | 91778 |
| PAT-03533 | Joseph Davis | 67 | Yes | Medicare | 8 | 3 | 41 | 89909 |
| PAT-00999 | Chloe Johnson | 42 | No | Private Insurance | 8 | 2 | 34 | 35721 |
| PAT-02975 | Ryan Taylor | 82 | Yes | Medicare | 7 | 1 | 48 | 124002 |
| PAT-03723 | Nadia Rodriguez | 69 | Yes | Medicare | 7 | 3 | 48 | 91200 |
| PAT-02765 | Evelyn Davis | 83 | Yes | Medicare | 7 | 2 | 42 | 88272 |
| PAT-01301 | Thomas Gonzalez | 48 | Yes | Private Insurance | 7 | 2 | 38 | 73540 |

