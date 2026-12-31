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


def check_question(w, i, q, a, seen):
    if not q:
        err(f"{w}: سؤال {i} بلا نص")
    if len(a) != 4 or len(set(a)) != 4 or not all(a):
        err(f"{w}: سؤال {i} يحتاج أربعة خيارات مختلفة")
    if q in seen:
        err(f"{w}: سؤال {i} مكرر")
    seen.add(q)


for f in ROOT.rglob("*.json"):
    if not {"_site", "node_modules", ".git"} & set(f.relative_to(ROOT).parts):
        load(f.relative_to(ROOT).as_posix())

# محتوى لوحة الإدارة. يُنشأ فارغاً عند غيابه حتى لا يطلب الموقع ملفاً مفقوداً.
(ROOT / "content").mkdir(exist_ok=True)
for name, blank in (("library", {"items": []}), ("quizzes", {"banks": {}}), ("settings", {}), ("results", {"archive": {}}), ("admissions", {"datasets": []}), ("news-status", {})):
    p = ROOT / f"content/{name}.json"
    if not p.exists():
        p.write_text(json.dumps({"schema": 1, **blank}, indent=2) + "\n", encoding="utf-8")

# الصفوف والمواد وبنوك الأسئلة: بنك لكل صف ومادة، بمحاور ومستويات وشرح
cat, idx = load("data/catalog.json"), load("data/bank/index.json")
if cat and idx:
    stages, subjects, ids, banks, total = {s["id"] for s in cat["stages"]}, cat["subjects"], set(), {}, 0
    if idx.get("status") != "practice" or "ليست أسئلة وزارية" not in idx.get("label", ""):
        err("bank/index: يجب أن يوضح label أن الأسئلة تدريبية وليست وزارية")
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
            ref = idx["grades"].get(gid, {}).get(s)
            if not ref:
                err(f"bank/index: لا يوجد بنك لمادة {s} في {gid}")
                continue
            banks.setdefault(ref["f"], set()).add(re.sub(r"-.*", "", gid))
    for name, years in banks.items():
        if len(years) > 1:
            err(f"bank/{name}: مشترك بين صفوف مختلفة {sorted(years)}")
        b, seen, n = load(f"data/bank/{name}.json"), set(), 0
        for u in (b or {}).get("units", []):
            if {q[0] for q in u["q"]} != {1, 2, 3}:
                err(f"bank/{name}: المحور {u['name']} لا يغطي المستويات الثلاثة")
            for lv, q, a, e in u["q"]:
                n += 1
                check_question(f"bank/{name}", n, q, a, seen)
                if not e:
                    err(f"bank/{name}: سؤال {n} بلا شرح")
        total += n
    notes.append(f"{len(ids)} صفاً، {len(subjects)} مادة، {len(banks)} بنكاً، {total} سؤالاً")

    grade_ids = {g["id"]: g for g in cat["grades"]}
    for gid, bank in ((load("content/quizzes.json") or {}).get("banks") or {}).items():
        for s, b in bank.items():
            if gid not in grade_ids or s not in subjects:
                err(f"content/quizzes: {gid}/{s} غير موجود")
            seen = set()
            for i, q in enumerate(b.get("questions", []), 1):
                check_question(f"content/quizzes {gid}/{s}", i, q.get("q"), q.get("a", []), seen)
    own = load("content/admissions.json") or {}
    for d in own.get("datasets", []):
        if not is_url((d.get("source") or {}).get("url")):
            err(f"content/admissions: جدول {d.get('year')} بلا رابط مصدر")
    for ys in ((load("content/results.json") or {}).get("archive") or {}).values():
        for y, rs in ys.items():
            for v in rs.values():
                if not is_url(v.get("url")) or not is_url(v.get("source")):
                    err(f"content/results: رابط سنة {y} يحتاج رابطاً ومصدراً")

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
            elif it.get("subject") not in cat["subjects"]:
                err(f"{w}: مادة غير موجودة")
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
priv = load("data/admissions/private-2026-2027.json")
if priv:
    if not all(is_url(x.get("url")) for x in priv["sources"]):
        err("private: مصدر رسمي مفقود")
    for i, r in enumerate(priv["rows"], 1):
        if not (0 <= r[0] < len(priv["uni"]) and (r[1] is None or 0 <= r[1] < len(priv["col"])) and 0 <= r[2] < len(priv["dep"])):
            err(f"private: مرجع خارج النطاق في الصف {i}"); break
        if any(v is not None and not 50_000 <= v <= 50_000_000 for v in r[3:5]):
            err(f"private: أجور غير منطقية في الصف {i}")
    notes.append(f"{len(priv['rows'])} قسماً أهلياً")
for rel in ("data/admissions/institutions.json", "data/admissions/channels.json", "data/results.json"):
    load(rel)

# إعدادات اللوحة: قوائم بعناصر لها معرّف، ومواعيد بتاريخ صحيح
settings = load("content/settings.json") or {}
for key in ("notices", "pages", "exams", "links"):
    ids = [x.get("id") for x in settings.get(key) or []]
    if None in ids or len(ids) != len(set(ids)):
        err(f"content/settings: عناصر {key} بلا معرّف أو بمعرّف مكرر")
for x in settings.get("exams") or []:
    if not re.fullmatch(r"\d{4}-\d\d-\d\d", str(x.get("date"))):
        err(f"content/settings: تاريخ امتحان غير صحيح: {x.get('title')}")

# الأخبار: يجب أن يبقى لكل خبر تاريخ ورابط أصلي
news = load("news.json")
if news:
    ids = [n.get("id") for n in news["items"]]
    if len(ids) != len(set(ids)):
        err("news.json: أخبار مكررة")
    for n in news["items"]:
        if not n.get("title") or not is_url(n.get("url")) or (n.get("kind", "official") == "official" and "t.me/" not in n["url"]):
            err(f"news.json: الخبر {n.get('id')} بلا عنوان أو رابط أصلي")
    notes.append(f"{len(ids)} أخبار")

# الاستيرادات والملفات المشار إليها
# (نتبع السلسلة من main.js فقط، فلا توقف النشرَ ملفاتُ إصدار قديم بقيت في المستودع)
queue, done = [ROOT / "js/main.js"], set()
while queue:
    f = queue.pop()
    if f in done:
        continue
    done.add(f)
    src = f.read_text(encoding="utf-8")
    for m in re.findall(r"""(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]""", src):
        t = (f.parent / m).resolve()
        if not t.is_file():
            err(f"{f.relative_to(ROOT)}: استيراد مفقود {m}")
        elif t.is_relative_to(ROOT / "js"):
            queue.append(t)
html = (ROOT / "index.html").read_text(encoding="utf-8")
refs = [(r, ROOT) for r in re.findall(r"""(?:src|href)=["']([^"'#]+)["']""", html)]
for name in ("style", "app", "student", "admin"):
    refs += [(r.strip("\"'"), ROOT / "css") for r in re.findall(r"url\(([^)]+)\)", (ROOT / f"css/{name}.css").read_text(encoding="utf-8"))]
refs += [(f"assets/statues/{n}.bin", ROOT) for f in ("emblem", "stations") for n in re.findall(r"statue\('(\w+)'", (ROOT / f"js/scenes/{f}.js").read_text(encoding="utf-8"))]
refs += [(r, ROOT) for r in ("assets/audio/study-loop.mp3", "vendor/three.bundle.min.js", "vendor/pdfjs/pdf.min.js", "vendor/pdfjs/pdf.worker.min.js")]
for r, base in refs:
    if not re.match(r"^(https?:|data:|mailto:)", r) and not (base / r.split("?")[0]).resolve().is_file():
        err(f"ملف مفقود: {r}")
dup = [i for i in set(re.findall(r'\bid="([^"]+)"', html)) if len(re.findall(rf'\bid="{re.escape(i)}"', html)) > 1]
if dup:
    err(f"index.html: معرّفات مكررة {dup}")

# مسارات محلية أو أسرار
BAD = [(r"(?:file:///|/home/\w|/Users/\w|/workspace/|[A-Z]:\\\\Users)", "مسار محلي"),
       (r"\b\d{8,10}:AA[\w-]{30,}\b", "توكن بوت تيليجرام"), (r"\bgh[pousr]_\w{30,}|github_pat_\w{20,}|\bsk-[\w-]{20,}|AIza[\w-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY", "مفتاح سري")]
for f in ROOT.rglob("*"):
    rel = f.relative_to(ROOT)
    if f == Path(__file__).resolve() or not f.is_file() or {"_site", ".git", "node_modules"} & set(rel.parts):
        continue
    if rel.parts[0] != "vendor" and f.suffix in {".js", ".json", ".html", ".css", ".py", ".yml", ".md", ".txt", ".svg"}:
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
