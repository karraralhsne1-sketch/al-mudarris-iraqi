#!/usr/bin/env python3
"""يحوّل ملفات الحدود الدنيا الرسمية (PDF) وصفحات دليل الجامعات إلى JSON يقرؤه الموقع.

الاستخدام:
  pip install pdfplumber beautifulsoup4
  python scripts/import_admissions.py cutoffs --year 2026-2027 --published 2026-10-17 \
      --general general.pdf --general-url URL --gifted gifted.pdf --gifted-url URL
  python scripts/import_admissions.py institutions --public DIR --private DIR   # صفحات HTML محفوظة

لا يضيف السكربت أي قيمة غير موجودة في المصدر. يتوقف إن كان الترقيم ناقصاً أو المعدل لا يطابق المجموع.
"""
from __future__ import annotations
import argparse, json, re, sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "admissions"
# ترتيب الأنماط مهم: الأخص أولاً
CITIES = [
    ("baghdad", r"بغداد|الكرخ|الرصافة|المنصور|الزعفرانية|المستنصرية|النهرين|التكنولوجية|العراقية|ابن سينا|تكنولوجيا المعلومات|تكنلوجيا المعلومات"),
    ("babylon", r"بابل|القاسم|المسيب|الحلة"), ("basra", r"بصرة|القرنة"),
    ("nineveh", r"الموصل|نينوى|الحمدانية|تلعفر"), ("najaf", r"النجف|الكوفة|جابر بن حيان"),
    ("karbala", r"كربلاء"), ("anbar", r"انبار|أنبار|الفلوجة|الرمادي|هيت|القائم"),
    ("diyala", r"ديالى|بعقوبة|بلدروز"), ("kirkuk", r"كركوك|الحويجة"),
    ("salahdin", r"صلاح الدين|تكريت|سامراء|الدور|بلد\b"), ("wasit", r"واسط|الكوت|الصويرة|العزيزية"),
    ("maysan", r"ميسان|مدينة العمارة"), ("dhiqar", r"ذي قار|سومر|الناصرية|الشطرة|الرفاعي"),
    ("qadisiyah", r"القادسية|الديوانية"), ("muthanna", r"المثنى|السماوة"),
    ("erbil", r"اربيل|أربيل"), ("sulaymaniyah", r"السليمانية"), ("duhok", r"دهوك|زاخو"), ("halabja", r"حلبجة"),
]
TECH = re.compile("التقنية (الوسطى|الجنوبية|الشمالية)|الفرات الاوسط")
TECH_HQ = {"الوسطى": "baghdad", "الجنوبية": "basra", "الشمالية": "nineveh", "الفرات الاوسط": "najaf"}

def city(text: str) -> str | None:
    for key, pat in CITIES:
        if re.search(pat, text):
            return key
    return None

def unbidi(cell: str | None) -> str:
    """pdfplumber يعيد العربية بترتيب بصري؛ نعكسها ونعيد الأرقام متعددة الخانات إلى أصلها."""
    s = re.sub(r"\s+", " ", " ".join((cell or "").split("\n")))[::-1]
    s = re.sub(r"\d{2,}", lambda m: m.group()[::-1], s)
    return re.sub(r"\s*/\s*", "/", s).strip()

def fix_lam_alef(page) -> None:
    """رابطة «لا» محرف واحد في الملف؛ نقلب حرفيها مسبقاً لأن السطر كله يُعكس لاحقاً."""
    for c in page.objects.get("char", []):
        if len(c["text"]) > 1:
            c["text"] = c["text"][::-1]

def parse_pdf(path: str, channel: str) -> list[dict]:
    import pdfplumber
    rows = []
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            fix_lam_alef(page)
            for table in page.extract_tables():
                for r in table:
                    if len(r) != 7 or not (r[6] or "").strip().isdigit():
                        continue
                    tie, avg, total, gender, branch, name, n = r
                    parts = [p.strip() for p in unbidi(name).split("/") if p.strip()]
                    total, avg = float(total), float(avg)
                    if abs(total / 7 - avg) > 0.011:
                        raise SystemExit(f"{path}: صف {n}: المعدل {avg} لا يطابق المجموع {total}")
                    uni, rest = parts[0], parts[1:]
                    if TECH.search(uni):
                        gov = city(" / ".join(rest)); inferred = gov is not None
                        gov = gov or next(v for k, v in TECH_HQ.items() if k in uni)
                    else:
                        gov = city(uni); inferred = False
                    rows.append({"n": int(n), "ch": channel, "uni": uni, "col": rest[0] if rest else "",
                                 "dep": " / ".join(rest[1:]), "gov": gov, "br": unbidi(branch), "g": unbidi(gender),
                                 "min": total, "avg": avg, "tie": int(tie) if (tie or "").strip().isdigit() else None})
    ns = [r["n"] for r in rows]
    if ns != list(range(1, len(ns) + 1)):
        missing = sorted(set(range(1, max(ns) + 1)) - set(ns))
        raise SystemExit(f"{path}: ترقيم ناقص {missing[:20]}")
    return rows

def cutoffs(a):
    rows = parse_pdf(a.general, "general") + (parse_pdf(a.gifted, "gifted") if a.gifted else [])
    bad = sorted({r["uni"] for r in rows if not r["gov"]})
    if bad:
        raise SystemExit(f"جامعات بلا محافظة: {bad}")
    cols = ["n", "ch", "uni", "col", "dep", "gov", "br", "g", "min", "avg", "tie"]
    lookup = {c: sorted({r[c] for r in rows}) for c in ("ch", "uni", "col", "dep", "gov", "br", "g")}
    idx = {c: {v: i for i, v in enumerate(vs)} for c, vs in lookup.items()}
    data = {"schema": 1, "year": a.year, "publishedAt": a.published, "importedAt": date.today().isoformat(),
            "publisher": "وزارة التعليم العالي والبحث العلمي — دائرة الدراسات والتخطيط والمتابعة",
            "sources": [s for s in ({"channel": "general", "url": a.general_url}, {"channel": "gifted", "url": a.gifted_url}) if s["url"]],
            "columns": cols, "lookup": lookup,
            "rows": [[idx[c][r[c]] if c in idx else r[c] for c in cols] for r in rows]}
    OUT.mkdir(parents=True, exist_ok=True)
    f = OUT / f"cutoffs-{a.year}.json"
    f.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    ix = OUT / "index.json"
    index = json.loads(ix.read_text(encoding="utf-8")) if ix.exists() else {"schema": 1, "years": []}
    index["years"] = sorted([y for y in index["years"] if y["year"] != a.year] +
        [{"year": a.year, "file": f.name, "count": len(rows), "publishedAt": a.published}], key=lambda y: y["year"], reverse=True)
    ix.write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{f.name}: {len(rows)} صفاً، {len(lookup['uni'])} جامعة، {len(lookup['gov'])} محافظة، فروع {lookup['br']}")

def institutions(a):
    from bs4 import BeautifulSoup
    out, seen = [], set()
    for kind, d in (("public", a.public), ("private", a.private)):
        for p in sorted(Path(d).glob("*.html"), key=lambda p: int(re.sub(r"\D", "", p.stem))):
            for c in BeautifulSoup(p.read_text(encoding="utf-8"), "html.parser").select(".profile-card"):
                name = re.sub(r"\s+", " ", c.select_one(".attaches-name").get_text()).strip()
                if not name or name in seen: continue
                seen.add(name)
                link = next((x["href"] for x in c.select("a[href]") if "الإلكتروني" in x.get_text()), "")
                m = re.search(r"(https?://)?([\w-]+(\.[\w-]+)+(/[^\s]*)?)", link)
                loc = c.select_one("[data-location]"); loc = re.sub(r"\s+", " ", loc["data-location"]).strip() if loc else ""
                yr = c.select_one(".title[data-year]"); yr = yr["data-year"].strip() if yr else ""
                out.append({"name": name, "kind": kind, "gov": city(loc) or city(name), "location": loc,
                            "founded": yr if re.fullmatch(r"\d{4}", yr) else None,
                            "url": ((m.group(1) or "https://") + m.group(2)) if m else None})
    data = {"schema": 1, "fetchedAt": date.today().isoformat(), "publisher": "وزارة التعليم العالي والبحث العلمي",
            "sources": ["https://www.mohesr.gov.iq/ar/public_universities", "https://www.mohesr.gov.iq/ar/private_universities"], "items": out}
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "institutions.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(out), "مؤسسة؛ بلا محافظة:", [(i["name"], i["location"]) for i in out if not i["gov"]])

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    c = sp.add_parser("cutoffs"); c.set_defaults(fn=cutoffs)
    for f in ("--year", "--published", "--general", "--general-url"): c.add_argument(f, required=True)
    c.add_argument("--gifted"); c.add_argument("--gifted-url")
    i = sp.add_parser("institutions"); i.set_defaults(fn=institutions)
    i.add_argument("--public", required=True); i.add_argument("--private", required=True)
    a = ap.parse_args(); a.fn(a)
