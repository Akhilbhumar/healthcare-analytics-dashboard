"""
02_eda_analysis.py
------------------
Exploratory Data Analysis (EDA) & Visualization Script
using Pandas, NumPy, Matplotlib, and Seaborn.

Outputs summary tables to stdout and saves publication-quality PNG charts
to python/outputs/ for portfolio README & slide decks.
"""

from pathlib import Path
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data" / "processed"
FIG_DIR = ROOT / "python" / "outputs"
FIG_DIR.mkdir(parents=True, exist_ok=True)

sns.set_theme(style="whitegrid", palette="deep")
PALETTE = {
    "navy": "#0F3D5E",
    "teal": "#0E9AA7",
    "coral": "#E05A47",
    "amber": "#F2A541",
    "slate": "#5B6C7D",
}


def load_merged_data() -> tuple[pd.DataFrame, pd.DataFrame]:
    admissions = pd.read_csv(DATA_DIR / "admissions_clean.csv", parse_dates=["admission_date", "discharge_date"])
    patients = pd.read_csv(DATA_DIR / "patients_clean.csv")
    departments = pd.read_csv(DATA_DIR / "departments.csv")
    doctors = pd.read_csv(DATA_DIR / "doctors.csv")

    df = (
        admissions
        .merge(patients[["patient_id", "age", "gender", "chronic_condition", "city"]], on="patient_id", how="left")
        .merge(departments[["department_id", "department_name", "bed_capacity", "sla_wait_minutes"]], on="department_id", how="left")
        .merge(doctors[["doctor_id", "doctor_name", "shift"]], on="doctor_id", how="left")
    )

    df["year_month"] = df["admission_date"].dt.to_period("M").astype(str)
    df["age_group"] = pd.cut(
        df["age"],
        bins=[-1, 17, 39, 59, 74, 120],
        labels=["0-17", "18-39", "40-59", "60-74", "75+"],
    )
    df["sla_met"] = df["waiting_time_minutes"] <= df["sla_wait_minutes"]
    return df, departments


def compute_bed_occupancy(df: pd.DataFrame, departments: pd.DataFrame) -> pd.DataFrame:
    """Exact bed-day overlap calculation per department across 2024-01-01 to 2025-12-31."""
    period_start = pd.Timestamp("2024-01-01")
    period_end = pd.Timestamp("2026-01-01")
    total_days = (period_end - period_start).days

    clamped_start = df["admission_date"].clip(lower=period_start)
    clamped_end = df["discharge_date"].clip(upper=period_end)
    df = df.copy()
    df["in_period_bed_days"] = np.maximum(0, (clamped_end - clamped_start).dt.days)

    summary = (
        df.groupby(["department_id", "department_name", "bed_capacity", "sla_wait_minutes"], as_index=False)
        .agg(
            admissions=("admission_id", "count"),
            bed_days=("in_period_bed_days", "sum"),
            avg_wait=("waiting_time_minutes", "mean"),
            sla_pct=("sla_met", "mean"),
            avg_los=("length_of_stay_days", "mean"),
            readmit_pct=("readmitted_30d", "mean"),
            revenue=("total_cost_usd", "sum"),
        )
    )
    summary["occupancy_pct"] = (summary["bed_days"] / (summary["bed_capacity"] * total_days)) * 100
    summary["sla_pct"] *= 100
    summary["readmit_pct"] *= 100
    return summary.sort_values("admissions", ascending=False)


def print_statistical_summary(df: pd.DataFrame, dept_summary: pd.DataFrame) -> None:
    print("=== HOSPITAL-WIDE KPIs ===")
    print(f"Total Admissions:      {len(df):,}")
    print(f"Unique Patients:       {df['patient_id'].nunique():,}")
    print(f"Avg Waiting Time:      {df['waiting_time_minutes'].mean():.1f} min (Median: {df['waiting_time_minutes'].median():.1f}, P90: {np.percentile(df['waiting_time_minutes'], 90):.1f})")
    print(f"Avg Length of Stay:    {df['length_of_stay_days'].mean():.2f} days")
    print(f"30-Day Readmit Rate:   {df['readmitted_30d'].mean() * 100:.2f}%")
    print(f"Total Revenue:         ${df['total_cost_usd'].sum():,.0f}")
    print(f"Avg Satisfaction:      {df['patient_satisfaction'].mean():.2f} / 5.0")

    print("\n=== CORRELATION MATRIX (NUMERIC METRICS) ===")
    corr_cols = ["age", "waiting_time_minutes", "length_of_stay_days", "total_cost_usd", "patient_satisfaction", "readmitted_30d"]
    print(df[corr_cols].corr().round(3).to_string())

    print("\n=== DEPARTMENT SCORECARD ===")
    cols = ["department_name", "admissions", "occupancy_pct", "avg_wait", "sla_wait_minutes", "sla_pct", "avg_los", "readmit_pct"]
    print(dept_summary[cols].round(2).to_string(index=False))


def save_charts(df: pd.DataFrame, dept_summary: pd.DataFrame) -> None:
    # Chart 1: Monthly Admissions vs Discharges
    monthly_adm = df.groupby("year_month").size()
    dis_period = df[df["discharge_date"] <= "2025-12-31"]
    monthly_dis = dis_period.groupby(dis_period["discharge_date"].dt.to_period("M").astype(str)).size()
    trend = pd.DataFrame({"Admissions": monthly_adm, "Discharges": monthly_dis}).fillna(0)

    fig, ax = plt.subplots(figsize=(11, 4.8))
    ax.plot(trend.index, trend["Admissions"], marker="o", color=PALETTE["navy"], linewidth=2.2, label="Admissions")
    ax.plot(trend.index, trend["Discharges"], marker="s", color=PALETTE["teal"], linewidth=2.0, linestyle="--", label="Discharges")
    ax.set_title("Monthly Hospital Admissions vs. Discharges (2024–2025)", fontsize=13, fontweight="bold")
    ax.set_ylabel("Patient Encounters")
    ax.tick_params(axis="x", rotation=45)
    ax.legend()
    plt.tight_layout()
    fig.savefig(FIG_DIR / "01_monthly_admissions_discharges.png", dpi=150)
    plt.close(fig)

    # Chart 2: Department Bed Occupancy & Avg Waiting Time vs SLA
    fig, axes = plt.subplots(1, 2, figsize=(13, 5))
    ordered_occ = dept_summary.sort_values("occupancy_pct")
    axes[0].barh(ordered_occ["department_name"], ordered_occ["occupancy_pct"], color=PALETTE["teal"])
    axes[0].axvline(85, color=PALETTE["coral"], linestyle="--", linewidth=1.5, label="85% High-Load Threshold")
    axes[0].set_title("Bed Occupancy Rate by Department (%)", fontweight="bold")
    axes[0].set_xlabel("Occupancy %")
    axes[0].legend()

    ordered_wait = dept_summary.sort_values("avg_wait")
    colors = [PALETTE["coral"] if r.avg_wait > r.sla_wait_minutes else PALETTE["navy"] for r in ordered_wait.itertuples()]
    axes[1].barh(ordered_wait["department_name"], ordered_wait["avg_wait"], color=colors, label="Avg Wait (min)")
    axes[1].scatter(ordered_wait["sla_wait_minutes"], ordered_wait["department_name"], color=PALETTE["amber"], s=70, zorder=5, label="SLA Target")
    axes[1].set_title("Avg Waiting Time vs. SLA Target (min)", fontweight="bold")
    axes[1].set_xlabel("Minutes")
    axes[1].legend()

    plt.tight_layout()
    fig.savefig(FIG_DIR / "02_department_occupancy_and_wait.png", dpi=150)
    plt.close(fig)

    # Chart 3: Readmission Heatmap (Department x Age Group)
    pivot = df.pivot_table(index="department_name", columns="age_group", values="readmitted_30d", aggfunc="mean", observed=False) * 100
    fig, ax = plt.subplots(figsize=(9, 5.2))
    sns.heatmap(pivot, annot=True, fmt=".1f", cmap="YlOrRd", linewidths=0.5, cbar_kws={"label": "30-Day Readmission Rate (%)"}, ax=ax)
    ax.set_title("30-Day Readmission Rate (%) by Department & Age Group", fontsize=12, fontweight="bold")
    ax.set_xlabel("Age Group")
    ax.set_ylabel("")
    plt.tight_layout()
    fig.savefig(FIG_DIR / "03_readmission_heatmap.png", dpi=150)
    plt.close(fig)

    print(f"\nSaved 3 EDA charts to: {FIG_DIR}")


def main() -> None:
    df, departments = load_merged_data()
    dept_summary = compute_bed_occupancy(df, departments)
    print_statistical_summary(df, dept_summary)
    save_charts(df, dept_summary)


if __name__ == "__main__":
    main()
