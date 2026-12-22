"""
01_data_cleaning.py
-------------------
End-to-end Healthcare Data Cleaning & Feature Engineering Pipeline
using Pandas and NumPy.

Reads messy raw CSVs from data/raw/, resolves duplicates, standardizes text
casing/whitespace, fixes invalid negative values, imputes missing numeric and
categorical fields using group-level medians/modes, validates date integrity,
engineers analytical features (30-day readmission flag, age group, SLA flag,
bed-stay year/month), and writes clean outputs to data/processed/.
"""

from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
OUT_DIR = ROOT / "data" / "processed"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def clean_patients(df: pd.DataFrame) -> pd.DataFrame:
    """Deduplicate and standardize the patient master dimension."""
    initial_rows = len(df)
    df = df.copy()

    # 1. Remove exact duplicate patient rows
    df = df.drop_duplicates(subset=["patient_id"], keep="first")

    # 2. Standardize whitespace and casing
    df["patient_name"] = df["patient_name"].astype(str).str.strip().str.title()
    df["city"] = df["city"].astype(str).str.strip().str.title()
    df["state"] = df["state"].astype(str).str.strip().str.upper()

    # 3. Normalize gender labels ('f ', 'MALE' -> 'Female', 'Male')
    gender_map = {"m": "Male", "male": "Male", "f": "Female", "female": "Female"}
    df["gender"] = (
        df["gender"]
        .astype(str)
        .str.strip()
        .str.lower()
        .map(gender_map)
        .fillna("Other")
    )

    # 4. Impute missing insurance_type with mode by age bracket
    df["insurance_type"] = df["insurance_type"].replace(r"^\s*$", np.nan, regex=True)
    missing_ins = df["insurance_type"].isna().sum()
    df["insurance_type"] = df["insurance_type"].fillna(
        np.where(df["age"] >= 65, "Medicare", df["insurance_type"].mode()[0])
    )

    # 5. Enforce data types and validate realistic age range
    df["age"] = pd.to_numeric(df["age"], errors="coerce").clip(0, 120).astype(int)

    print(
        f"[Patients] Rows: {initial_rows} -> {len(df)} "
        f"(removed {initial_rows - len(df)} duplicates, imputed {missing_ins} insurance nulls)"
    )
    return df.sort_values("patient_id").reset_index(drop=True)


def clean_admissions(
    df: pd.DataFrame, departments: pd.DataFrame
) -> pd.DataFrame:
    """Clean admissions fact table and engineer clinical/operational features."""
    initial_rows = len(df)
    df = df.copy()

    # 1. Remove duplicate encounter rows
    df = df.drop_duplicates(subset=["admission_id"], keep="first")
    deduped = initial_rows - len(df)

    # 2. Standardize categorical strings
    text_cols = ["admission_type", "severity_level", "diagnosis", "treatment_category", "insurance_type"]
    for col in text_cols:
        df[col] = df[col].astype(str).str.strip().str.title()

    outcome_map = {
        "recovered": "Recovered",
        "improved": "Improved",
        "transferred": "Transferred",
        "ama": "AMA",
        "deceased": "Deceased",
    }
    df["discharge_outcome"] = (
        df["discharge_outcome"].astype(str).str.strip().str.lower().map(outcome_map)
    )

    # 3. Parse dates & validate chronological order
    df["admission_date"] = pd.to_datetime(df["admission_date"], errors="coerce")
    df["discharge_date"] = pd.to_datetime(df["discharge_date"], errors="coerce")
    df = df.dropna(subset=["admission_date", "discharge_date"])
    df = df[df["discharge_date"] > df["admission_date"]]

    # 4. Fix invalid negative waiting times & impute missing numerics via Dept median
    df["waiting_time_minutes"] = pd.to_numeric(df["waiting_time_minutes"], errors="coerce")
    invalid_wait = (df["waiting_time_minutes"] < 0).sum()
    df.loc[df["waiting_time_minutes"] < 0, "waiting_time_minutes"] = np.nan
    missing_wait = df["waiting_time_minutes"].isna().sum()
    dept_wait_median = df.groupby("department_id")["waiting_time_minutes"].transform("median")
    df["waiting_time_minutes"] = df["waiting_time_minutes"].fillna(dept_wait_median).round(0).astype(int)

    df["total_cost_usd"] = pd.to_numeric(df["total_cost_usd"], errors="coerce")
    missing_cost = df["total_cost_usd"].isna().sum()
    grp_cost_median = df.groupby(["department_id", "severity_level"])["total_cost_usd"].transform("median")
    df["total_cost_usd"] = df["total_cost_usd"].fillna(grp_cost_median).round(0).astype(int)

    df["patient_satisfaction"] = pd.to_numeric(df["patient_satisfaction"], errors="coerce")
    missing_sat = df["patient_satisfaction"].isna().sum()
    dept_sat_median = df.groupby("department_id")["patient_satisfaction"].transform("median")
    df["patient_satisfaction"] = df["patient_satisfaction"].fillna(dept_sat_median).round(1)

    # 5. Recompute Length of Stay deterministically from dates
    df["length_of_stay_days"] = (df["discharge_date"] - df["admission_date"]).dt.days

    # 6. Engineer 30-day readmission indicator per patient (equivalent to SQL LAG)
    df = df.sort_values(["patient_id", "admission_date", "admission_id"]).reset_index(drop=True)
    prev_discharge = df.groupby("patient_id")["discharge_date"].shift(1)
    df["days_since_last_discharge"] = (df["admission_date"] - prev_discharge).dt.days
    df["readmitted_30d"] = np.where(
        df["days_since_last_discharge"].notna() & (df["days_since_last_discharge"] <= 30),
        1,
        0,
    ).astype(int)

    # 7. Merge department SLA targets for SLA compliance feature
    sla_lookup = departments[["department_id", "sla_wait_minutes"]]
    df = df.merge(sla_lookup, on="department_id", how="left")
    df["sla_met"] = np.where(df["waiting_time_minutes"] <= df["sla_wait_minutes"], 1, 0)
    df = df.drop(columns=["sla_wait_minutes"])

    # 8. In-period discharge flag & ISO string export
    df["is_discharged_in_period"] = np.where(df["discharge_date"] <= "2025-12-31", 1, 0)
    df["admission_date"] = df["admission_date"].dt.strftime("%Y-%m-%d")
    df["discharge_date"] = df["discharge_date"].dt.strftime("%Y-%m-%d")

    df = df.sort_values("admission_id").reset_index(drop=True)

    print(
        f"[Admissions] Rows: {initial_rows} -> {len(df)} | "
        f"Duplicates removed: {deduped} | Invalid negative waits fixed: {invalid_wait} | "
        f"Imputed -> wait: {missing_wait}, cost: {missing_cost}, satisfaction: {missing_sat}"
    )
    print(f"[Admissions] Engineered 30-day readmissions: {df['readmitted_30d'].sum()} ({df['readmitted_30d'].mean()*100:.2f}%)")
    return df


def main() -> None:
    print("=== HEALTHCARE DATA CLEANING PIPELINE ===")
    departments = pd.read_csv(RAW_DIR / "raw_departments.csv")
    doctors = pd.read_csv(RAW_DIR / "raw_doctors.csv")
    raw_patients = pd.read_csv(RAW_DIR / "raw_patients.csv")
    raw_admissions = pd.read_csv(RAW_DIR / "raw_admissions.csv")

    patients_clean = clean_patients(raw_patients)
    admissions_clean = clean_admissions(raw_admissions, departments)

    departments.to_csv(OUT_DIR / "departments.csv", index=False)
    doctors.to_csv(OUT_DIR / "doctors.csv", index=False)
    patients_clean.to_csv(OUT_DIR / "patients_clean.csv", index=False)
    admissions_clean.to_csv(OUT_DIR / "admissions_clean.csv", index=False)
    print(f"\nSaved cleaned CSV files to: {OUT_DIR}")


if __name__ == "__main__":
    main()
