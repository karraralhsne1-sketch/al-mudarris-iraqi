#!/usr/bin/env python3
"""فحص سلامة الموقع قبل النشر: JSON، الأسئلة، المكتبة، القبولات، الاستيرادات، المسارات، الأسرار.

التشغيل:  python scripts/validate_site.py
يخرج برمز 1 عند وجود خطأ، فيتوقف النشر قبل وصول ملف تالف إلى الزوار.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
errors, notes = [], []
err = errors.append


def load(rel):
    try:
        return json.loads((ROOT / rel).read_text(encoding="utf-8"))
    except FileNotFoundError:
        err(f"{rel}: الملف مفقود")
    except ValueError as e:
        err(f"{rel}: JSON غير صالح: {e}")
    return None


def is_url(u):
    return isinstance(u, str) and re.match(r"^https?://[^\s]+$", u)


def check_questions(rel, name, qs):
    if len(qs) < 5:
        err(f"{rel}: {name} فيها {len(qs)} أسئلة، والمعاينة تحتاج 5")
    seen = set()
    for i, q in enumerate(qs, 1):
        a = q.get("a", [])
        if not q.get("q"):
            err(f"{rel}: {name} سؤال {i} بلا نص")
        if len(a) != 4 or len(set(a)) != 4 or not all(a):
            err(f"{rel}: {name} سؤال {i} يحتاج أربعة خيارات مختلفة")
        if q.get("q") in seen:
            err(f"{rel}: {name} سؤال {i} مكرر")
        seen.add(q.get("q"))


for f in ROOT.rglob("*.json"):
    if not {"_site", "node_modules", ".git"} & set(f.relative_to(ROOT).parts):
        load(f.relative_to(ROOT).as_posix())

# الصفوف والمواد وبنوك الأسئلة
cat = load("data/catalog.json")
if cat:
    stages, subjects, ids = {s["id"] for s in cat["stages"]}, cat["subjects"], set()
    banks = {}
    for g in cat["grades"]:
        gid = g["id"]
        if gid in ids:
            err(f"catalog: معرّف الصف {gid} مكرر")
        ids.add(gid)
        if g["stage"] not in stages:
            err(f"catalog: الصف {gid} يشير إلى مرحلة غير موجودة")
        for s in g["subjects"]:
            if s not in subjects:
                err(f"catalog: الصف {gid} فيه مادة غير معرفة: {s}")
            own = g.get("quizzes", {}).get(s)
            if own:
                b = load(f"data/{own}")
                if b:
                    check_questions(own, s, b.get("questions", []))
                    if not b.get("label") or b.get("status") not in ("practice", "official"):
                        err(f"{own}: يحتاج label و status")
                continue
            if g["bank"] not in banks:
                banks[g["bank"]] = load(f"data/quizzes/{g['bank']}.json") or {"subjects": {}}
            if s not in banks[g["bank"]]["subjects"]:
                err(f"quizzes/{g['bank']}: لا توجد أسئلة لمادة {s} ({gid})")
    for name, b in banks.items():
        if not b.get("label") or b.get("status") not in ("practice", "official"):
            err(f"quizzes/{name}: يحتاج label و status")
        if b.get("status") == "official" and not is_url(b.get("source")):
            err(f"quizzes/{name}: البنك الرسمي يحتاج source")
        for s, qs in b["subjects"].items():
            check_questions(f"quizzes/{name}", s, qs)
    notes.append(f"{len(ids)} صفاً، {len(subjects)} مادة، {sum(len(q) for b in banks.values() for q in b['subjects'].values())} سؤالاً")

    # محتوى لوحة الإدارة. يُنشأ فارغاً عند غيابه حتى لا يطلب الموقع ملفاً مفقوداً.
    (ROOT / "content").mkdir(exist_ok=True)
    for name, blank in (("library", {"schema": 1, "items": []}), ("quizzes", {"schema": 1, "banks": {}})):
        p = ROOT / f"content/{name}.json"
        if not p.exists():
            p.write_text(json.dumps(blank, indent=2) + "\n", encoding="utf-8")
    grade_ids = {g["id"]: g for g in cat["grades"]}
    for gid, bank in ((load("content/quizzes.json") or {}).get("banks") or {}).items():
        for s, b in bank.items():
            if s not in grade_ids.get(gid, {}).get("subjects", []):
                err(f"content/quizzes: {gid}/{s} غير موجود")
            check_questions("content/quizzes", f"{gid}/{s}", b.get("questions", []))

    lib = load("data/library.json")
    extra = load("content/library.json")
    if lib and extra:
        lib = {**lib, "items": lib["items"] + extra.get("items", [])}
    if lib:
        types, seen = {t["id"] for t in lib["types"]}, set()
        by_grade = {g["id"]: g for g in cat["grades"]}
        for i, it in enumerate(lib["items"], 1):
            w = f"library: العنصر {i}"
            if it.get("grade") not in by_grade:
                err(f"{w}: صف غير موجود")
            elif it.get("subject") not in by_grade[it["grade"]]["subjects"]:
                err(f"{w}: المادة ليست ضمن هذا الصف")
            if it.get("type") not in types:
                err(f"{w}: نوع غير معروف")
            if not it.get("title"):
                err(f"{w}: بلا عنوان")
            u = it.get("url", "")
            if not is_url(u) and not (ROOT / u).is_file():
                err(f"{w}: الملف أو الرابط غير موجود: {u}")
            if u in seen:
                err(f"{w}: رابط مكرر")
            seen.add(u)
        notes.append(f"{len(lib['items'])} ملفاً في المكتبة")

# القبولات
idx = load("data/admissions/index.json")
for y in (idx or {}).get("years", []):
    d = load(f"data/admissions/{y['file']}")
    if not d:
        continue
    col = {c: i for i, c in enumerate(d["columns"])}
    if len(d["rows"]) != y["count"]:
        err(f"{y['file']}: عدد الصفوف {len(d['rows'])} لا يطابق الفهرس {y['count']}")
    if not d.get("sources") or not all(is_url(s["url"]) for s in d["sources"]):
        err(f"{y['file']}: مصدر رسمي مفقود")
    for r in d["rows"]:
        if len(r) != len(col):
            err(f"{y['file']}: صف بعدد أعمدة خاطئ: {r[:3]}"); break
        for k, table in d["lookup"].items():
            v = r[col[k]]
            if isinstance(v, int) and isinstance(table, list) and not 0 <= v < len(table):
                err(f"{y['file']}: مرجع {k} خارج النطاق في التسلسل {r[0]}"); break
        if not 0 < r[col["avg"]] <= 120:
            err(f"{y['file']}: معدل غير منطقي في التسلسل {r[0]}")
    notes.append(f"{len(d['rows'])} حداً أدنى للسنة {y['year']}")
for rel in ("data/admissions/institutions.json", "data/admissions/channels.json", "data/results.json"):
    load(rel)

# الأخبار: يجب أن يبقى لكل خبر تاريخ ورابط أصلي
news = load("news.json")
if news:
    ids = [n.get("id") for n in news["items"]]
    if len(ids) != len(set(ids)):
        err("news.json: أخبار مكررة")
    for n in news["items"]:
        if not n.get("title") or not any(is_url(v) and "t.me/" in v for v in n.values() if isinstance(v, str)):
            err(f"news.json: الخبر {n.get('id')} بلا عنوان أو رابط أصلي")
    notes.append(f"{len(ids)} أخبار")

# الاستيرادات والملفات المشار إليها
for f in (ROOT / "js").rglob("*.js"):
    src = f.read_text(encoding="utf-8")
    for m in re.findall(r"""(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]""", src):
        if not (f.parent / m).resolve().is_file():
            err(f"{f.relative_to(ROOT)}: استيراد مفقود {m}")
html = (ROOT / "index.html").read_text(encoding="utf-8")
refs = [(r, ROOT) for r in re.findall(r"""(?:src|href)=["']([^"'#]+)["']""", html)]
refs += [(r, ROOT / "css") for r in re.findall(r"url\(([^)]+)\)", (ROOT / "css/style.css").read_text(encoding="utf-8"))]
for r, base in refs:
    if not re.match(r"^(https?:|data:|mailto:)", r) and not (base / r.split("?")[0]).resolve().is_file():
        err(f"ملف مفقود: {r}")
dup = [i for i in set(re.findall(r'\bid="([^"]+)"', html)) if len(re.findall(rf'\bid="{re.escape(i)}"', html)) > 1]
if dup:
    err(f"index.html: معرّفات مكررة {dup}")

# مسارات محلية أو أسرار
BAD = [(r"(?:file:///|/home/\w|/Users/\w|/workspace/|[A-Z]:\\\\Users)", "مسار محلي"),
       (r"\b\d{8,10}:AA[\w-]{30,}\b", "توكن بوت تيليجرام"), (r"\bgh[pousr]_\w{30,}|\bsk-[\w-]{20,}|AIza[\w-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY", "مفتاح سري")]
for f in ROOT.rglob("*"):
    rel = f.relative_to(ROOT)
    if f == Path(__file__).resolve() or not f.is_file() or {"_site", ".git", "node_modules"} & set(rel.parts):
        continue
    if f.suffix in {".js", ".json", ".html", ".css", ".py", ".yml", ".md", ".txt", ".svg"}:
        t = f.read_text(encoding="utf-8", errors="replace")
        for pat, what in BAD:
            if re.search(pat, t):
                err(f"{rel}: {what}")
    if f.name.startswith(".env") or f.suffix in {".pem", ".key"}:
        err(f"{rel}: ملف أسرار")

print("محتوى الموقع:", " · ".join(notes))
if errors:
    print(f"\n{len(errors)} خطأ:")
    print("\n".join(f"  - {e}" for e in errors))
    sys.exit(1)
print("الفحص ناجح: لا أخطاء.")
