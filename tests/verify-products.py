from pathlib import Path
import zipfile
DIST = Path(__file__).resolve().parent.parent / "product" / "dist"
for name, n in [("SCorpShift-US-LLC-SCorp-and-1099-Tax-Kit.zip", 4), ("SCorpShift-CPA-Bookkeeper-WhiteLabel-Suite.zip", 3)]:
    p = DIST / name; assert p.exists()
    with zipfile.ZipFile(p) as zf:
        assert zf.testzip() is None and len(zf.namelist()) >= n
        print(f"PASS: {name} ({len(zf.namelist())} files, {p.stat().st_size:,} bytes)")
