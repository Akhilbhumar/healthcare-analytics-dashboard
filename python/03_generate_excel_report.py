"""
03_generate_excel_report.py
---------------------------
Generates a formatted, multi-sheet Executive Excel Workbook (.xlsx)
with live Excel formulas (SUM, AVERAGE, IF, SUMIFS), conditional formatting,
styled KPI header cards, and embedded Excel charts.

Requires: pandas, openpyxl
Output:   excel/Healthcare_Analytics_Report.xlsx
"""

from pathlib import Path
import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.formatting.rule import ColorScaleRule
from openpyxl.chart import BarChart, LineChart, Reference

ROOT = Path(__file__).resolve().parent.parent
EXCEL_DIR = ROOT / "excel"
OUT_FILE = EXCEL_DIR / "Healthcare_Analytics_Report.xlsx"

NAVY = "0F3D5E"
TEAL = "0E9AA7"
LIGHT_BG = "F2F6FA"
BORDER_COLOR = "D0DAE5"

thin = Side(style="thin", color=BORDER_COLOR)
cell_border = Border(left=thin, right=thin, top=thin, bottom=thin)
header_fill = PatternFill("solid", fgColor=NAVY)
header_font = Font(color="FFFFFF", bold=True, size=10)
title_font = Font(color=NAVY, bold=True, size=15)


def write_df_sheet(ws, title: str, df: pd.DataFrame) -> None:
    ws["A1"] = title
    ws["A1"].font = title_font
    ws.row_dimensions[1].height = 26

    # Column headers on row 3
    for col_idx, col_name in enumerate(df.columns, start=1):
        cell = ws.cell(row=3, column=col_idx, value=col_name.replace("_", " ").title())
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = cell_border
    ws.row_dimensions[3].height = 26

    # Data rows
    for row_idx, row in enumerate(df.itertuples(index=False), start=4):
        for col_idx, val in enumerate(row, start=1):
            c = ws.cell(row=row_idx, column=col_idx, value=val)
            c.border = cell_border
            if row_idx % 2 == 0:
                c.fill = PatternFill("solid", fgColor=LIGHT_BG)

    # Auto-fit column widths
    for col_idx, col_name in enumerate(df.columns, start=1):
        max_len = max([len(str(col_name))] + [len(str(v)) for v in df.iloc[:, col_idx - 1].head(50)])
        ws.column_dimensions[ws.cell(row=3, column=col_idx).column_letter].width = min(max_len + 4, 28)

    ws.freeze_panes = "A4"


def main() -> None:
    dept_df = pd.read_csv(EXCEL_DIR / "department_kpi_summary.csv")
    monthly_df = pd.read_csv(EXCEL_DIR / "monthly_trends.csv")
    cohort_df = pd.read_csv(EXCEL_DIR / "readmission_by_cohort.csv")

    wb = Workbook()

    # Sheet 1: Executive Summary
    ws_exec = wb.active
    ws_exec.title = "Executive Summary"
    ws_exec.views.sheetView[0].showGridLines = False
    ws_exec["B2"] = "MetroCare Hospital — Healthcare Analytics Summary"
    ws_exec["B2"].font = Font(color=NAVY, bold=True, size=18)
    ws_exec["B3"] = "Reporting Period: Jan 2024 – Dec 2025 | Dynamic Formula-Linked Workbook"
    ws_exec["B3"].font = Font(color="5B6C7D", italic=True, size=10)

    kpis = [
        ("Total Admissions", "=SUM('Department KPIs'!E4:E11)", "#,##0"),
        ("Total Discharges", "=SUM('Department KPIs'!F4:F11)", "#,##0"),
        ("Hospital Bed Occupancy", "=SUM('Department KPIs'!G4:G11)/SUM('Department KPIs'!H4:H11)", "0.0%"),
        ("Weighted Avg Wait (min)", "=SUMPRODUCT('Department KPIs'!E4:E11,'Department KPIs'!J4:J11)/SUM('Department KPIs'!E4:E11)", "0.0"),
        ("30-Day Readmission Rate", "=SUM('Department KPIs'!M4:M11)/SUM('Department KPIs'!E4:E11)", "0.0%"),
        ("Total Revenue (USD)", "=SUM('Department KPIs'!P4:P11)", "$#,##0"),
    ]
    for i, (label, formula, num_fmt) in enumerate(kpis):
        col = 2 + i * 2
        lbl_cell = ws_exec.cell(row=5, column=col, value=label)
        lbl_cell.font = Font(color="FFFFFF", bold=True, size=9)
        lbl_cell.fill = PatternFill("solid", fgColor=TEAL)
        lbl_cell.alignment = Alignment(horizontal="center", vertical="center")
        val_cell = ws_exec.cell(row=6, column=col, value=formula)
        val_cell.font = Font(color=NAVY, bold=True, size=14)
        val_cell.fill = PatternFill("solid", fgColor=LIGHT_BG)
        val_cell.alignment = Alignment(horizontal="center", vertical="center")
        val_cell.number_format = num_fmt
        val_cell.border = cell_border
        ws_exec.column_dimensions[lbl_cell.column_letter].width = 23

    # Sheet 2: Department KPIs
    ws_dept = wb.create_sheet("Department KPIs")
    write_df_sheet(ws_dept, "Department Operational Scorecard", dept_df)
    ws_dept.conditional_formatting.add(
        "I4:I11",
        ColorScaleRule(start_type="num", start_value=60, start_color="63BE7B", mid_type="num", mid_value=78, mid_color="FFEB84", end_type="num", end_value=90, end_color="F8696B"),
    )
    chart_occ = BarChart()
    chart_occ.title = "Bed Occupancy (%) by Department"
    chart_occ.y_axis.title = "Occupancy %"
    data_ref = Reference(ws_dept, min_col=9, min_row=3, max_row=11)
    cats_ref = Reference(ws_dept, min_col=2, min_row=4, max_row=11)
    chart_occ.add_data(data_ref, titles_from_data=True)
    chart_occ.set_categories(cats_ref)
    chart_occ.legend = None
    ws_dept.add_chart(chart_occ, "B14")

    # Sheet 3: Monthly Trends
    ws_mon = wb.create_sheet("Monthly Trends")
    write_df_sheet(ws_mon, "Monthly Admissions, Discharges & Readmissions (2024–2025)", monthly_df)
    line = LineChart()
    line.title = "Monthly Admissions vs. Discharges"
    data_m = Reference(ws_mon, min_col=2, max_col=3, min_row=3, max_row=27)
    cats_m = Reference(ws_mon, min_col=1, min_row=4, max_row=27)
    line.add_data(data_m, titles_from_data=True)
    line.set_categories(cats_m)
    ws_mon.add_chart(line, "M3")

    # Sheet 4: Readmission Cohorts
    ws_coh = wb.create_sheet("Readmission Cohorts")
    write_df_sheet(ws_coh, "30-Day Readmission Rate by Department & Age Group", cohort_df)
    ws_coh.conditional_formatting.add(
        f"E4:E{3 + len(cohort_df)}",
        ColorScaleRule(start_type="percentile", start_value=10, start_color="63BE7B", mid_type="percentile", mid_value=50, mid_color="FFEB84", end_type="percentile", end_value=90, end_color="F8696B"),
    )

    wb.save(OUT_FILE)
    print(f"Generated Excel workbook: {OUT_FILE}")


if __name__ == "__main__":
    main()
