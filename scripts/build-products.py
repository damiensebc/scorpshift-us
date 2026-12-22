from pathlib import Path
import shutil, zipfile
from openpyxl import Workbook
from openpyxl.styles import Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parent.parent
BUILD, DIST = ROOT / "product" / "build", ROOT / "product" / "dist"
ICS = ROOT / "dist" / "downloads" / "us-1099-estimated-tax-2027.ics"
NAVY, BLUE, WHITE = "0F172A", "0284C7", "FFFFFF"
THIN = Side(border_style="thin", color="CBD5E1")
GRID = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)

def make_wb(out: Path, brand="SCorpShift US"):
    wb = Workbook(); ws = wb.active; ws.title = "LLC vs S-Corp"
    ws.merge_cells("A1:D1"); c = ws.cell(1, 1, f"{brand} — LLC vs S-Corp Tax Savings Modeller")
    c.fill = PatternFill("solid", fgColor=NAVY); c.font = Font(size=14, bold=True, color=WHITE)
    rows = [("Net Business Profit ($)", 120000, "Input"), ("Reasonable W-2 Salary ($)", 60000, "Input"), ("State Annual S-Corp Fee ($)", 0, "Input"), ("Payroll + 1120-S Overhead ($)", 1800, "Input"),
            ("LLC SE Tax (15.3% x 92.35%)", "=MIN(B3*0.9235,184500)*0.124+B3*0.9235*0.029", "Calc"),
            ("S-Corp FICA Tax on W-2", "=MIN(B4,184500)*0.124+B4*0.029", "Calc"),
            ("Net Annual S-Corp Savings", "=B7-B8-B5-B6", "Result")]
    for i, (lbl, val, kind) in enumerate(rows, 3):
        ws.cell(i, 1, lbl).border = GRID
        v = ws.cell(i, 2, val); v.number_format = "$#,##0"; v.border = GRID
        ws.cell(i, 3, kind).border = GRID
    ws.column_dimensions["A"].width = 34; ws.column_dimensions["B"].width = 18
    wb.save(out)

def zip_dir(src, dst):
    DIST.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in sorted(src.rglob("*")):
            if f.is_file(): zf.write(f, arcname=f.relative_to(src))

def main():
    if BUILD.exists(): shutil.rmtree(BUILD)
    t1, t2 = BUILD / "t1", BUILD / "t2"; t1.mkdir(parents=True); t2.mkdir(parents=True)
    make_wb(t1 / "LLC-vs-SCorp-Savings-Modeller.xlsx")
    (t1 / "Reasonable-Salary-Audit-Worksheet.html").write_text("<!DOCTYPE html><html><head><meta charset='utf-8'><title>IRS Reasonable Salary Worksheet</title></head><body style='font-family:Arial;max-width:780px;margin:32px auto;padding:0 20px;'><h1>IRS Reasonable Compensation Documentation Sheet</h1><p>Log role duties, hours spent per function, BLS/Glassdoor market comps &amp; annual board approval date.</p></body></html>", encoding="utf-8")
    if ICS.exists(): shutil.copy2(ICS, t1 / "us-1099-estimated-tax-2027.ics")
    (t1 / "README-START-HERE.txt").write_text("SCorpShift US — LLC, S-Corp & 1099 Tax Kit\n", encoding="utf-8")
    zip_dir(t1, DIST / "SCorpShift-US-LLC-SCorp-and-1099-Tax-Kit.zip")

    make_wb(t2 / "Client-LLC-vs-SCorp-Modeller-Unbranded.xlsx", "Your Firm")
    (t2 / "5-Client-SCorp-Advisory-Email-Scripts.md").write_text("# 5 CPA Client S-Corp Advisory Emails\n\n## 1. $85k+ Profit Threshold Alert\n## 2. Form 2553 March 15 Deadline\n## 3. Reasonable Salary Review\n## 4. QBI Deduction Optimization\n## 5. Year-End Tax Planning Call\n", encoding="utf-8")
    (t2 / "LICENSE-UNLIMITED-CLIENT-USE.txt").write_text("Unlimited-client white-label licence for US CPAs, EAs & bookkeepers.\n", encoding="utf-8")
    zip_dir(t2, DIST / "SCorpShift-CPA-Bookkeeper-WhiteLabel-Suite.zip")
    print("Built 2 SCorpShift US product archives.")

if __name__ == "__main__": main()
