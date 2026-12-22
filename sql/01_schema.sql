-- =============================================================================
-- 01_schema.sql
-- Healthcare Data Analytics & Patient Insights Dashboard
-- Normalized Star-Schema DDL (SQLite / ANSI SQL compatible)
-- =============================================================================

PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS admissions;
DROP TABLE IF EXISTS doctors;
DROP TABLE IF EXISTS patients;
DROP TABLE IF EXISTS departments;

-- Dimension: Hospital Departments
CREATE TABLE departments (
    department_id       TEXT PRIMARY KEY,
    department_name     TEXT NOT NULL UNIQUE,
    floor_number        INTEGER NOT NULL,
    bed_capacity        INTEGER NOT NULL CHECK (bed_capacity > 0),
    sla_wait_minutes    INTEGER NOT NULL CHECK (sla_wait_minutes > 0),
    avg_daily_cost      REAL NOT NULL CHECK (avg_daily_cost > 0),
    head_of_department  TEXT NOT NULL
);

-- Dimension: Physicians / Doctors
CREATE TABLE doctors (
    doctor_id           TEXT PRIMARY KEY,
    doctor_name         TEXT NOT NULL,
    department_id       TEXT NOT NULL,
    specialty           TEXT NOT NULL,
    years_experience    INTEGER NOT NULL CHECK (years_experience >= 0),
    shift               TEXT NOT NULL CHECK (shift IN ('Day', 'Evening', 'Night')),
    FOREIGN KEY (department_id) REFERENCES departments(department_id)
);

-- Dimension: Patients
CREATE TABLE patients (
    patient_id          TEXT PRIMARY KEY,
    patient_name        TEXT NOT NULL,
    age                 INTEGER NOT NULL CHECK (age BETWEEN 0 AND 120),
    gender              TEXT NOT NULL CHECK (gender IN ('Male', 'Female', 'Other')),
    blood_group         TEXT NOT NULL,
    city                TEXT NOT NULL,
    state               TEXT NOT NULL,
    insurance_type      TEXT NOT NULL,
    chronic_condition   TEXT NOT NULL CHECK (chronic_condition IN ('Yes', 'No'))
);

-- Fact Table: Patient Admissions & Discharges
CREATE TABLE admissions (
    admission_id              TEXT PRIMARY KEY,
    patient_id                TEXT NOT NULL,
    department_id             TEXT NOT NULL,
    doctor_id                 TEXT NOT NULL,
    admission_date            TEXT NOT NULL, -- ISO YYYY-MM-DD
    discharge_date            TEXT NOT NULL, -- ISO YYYY-MM-DD
    admission_type            TEXT NOT NULL CHECK (admission_type IN ('Emergency', 'Elective', 'Urgent', 'Transfer')),
    severity_level            TEXT NOT NULL CHECK (severity_level IN ('Low', 'Moderate', 'High', 'Critical')),
    diagnosis                 TEXT NOT NULL,
    treatment_category        TEXT NOT NULL,
    waiting_time_minutes      INTEGER NOT NULL CHECK (waiting_time_minutes >= 0),
    length_of_stay_days       INTEGER NOT NULL CHECK (length_of_stay_days >= 1),
    total_cost_usd            REAL NOT NULL CHECK (total_cost_usd >= 0),
    insurance_type            TEXT NOT NULL,
    discharge_outcome         TEXT NOT NULL CHECK (discharge_outcome IN ('Recovered', 'Improved', 'Transferred', 'AMA', 'Deceased')),
    patient_satisfaction      REAL NOT NULL CHECK (patient_satisfaction BETWEEN 1.0 AND 5.0),
    days_since_last_discharge INTEGER,
    readmitted_30d            INTEGER NOT NULL CHECK (readmitted_30d IN (0, 1)),
    is_discharged_in_period   INTEGER NOT NULL CHECK (is_discharged_in_period IN (0, 1)),
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    FOREIGN KEY (department_id) REFERENCES departments(department_id),
    FOREIGN KEY (doctor_id) REFERENCES doctors(doctor_id)
);

-- Indexes for analytical query performance
CREATE INDEX idx_admissions_date ON admissions(admission_date);
CREATE INDEX idx_admissions_discharge ON admissions(discharge_date);
CREATE INDEX idx_admissions_dept ON admissions(department_id);
CREATE INDEX idx_admissions_patient ON admissions(patient_id, admission_date);
CREATE INDEX idx_admissions_doctor ON admissions(doctor_id);
CREATE INDEX idx_doctors_dept ON doctors(department_id);
