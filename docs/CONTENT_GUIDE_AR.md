# دليل المحتوى

كل المحتوى في مجلد `data/`. بعد أي تعديل شغّل `python scripts/validate_site.py`.

أسهل طريقة لإضافة الكتب والأسئلة هي لوحة الإدارة `#/admin`. ما يلي للتعديل اليدوي.

## إضافة ملف إلى المكتبة

في `data/library.json` أضف عنصراً داخل `items`:

```json
{
  "grade": "s6-sci",
  "subject": "physics",
  "type": "booklets",
  "title": "ملزمة الفصل الأول",
  "year": "2026-2027",
  "source": "اسم الأستاذ أو الجهة",
  "url": "https://example.com/file.pdf"
}
```

- `grade`: معرّف الصف من `catalog.json`، مثل `p1` و`m3` و`s6-lit`.
- `type`: ‏`books` كتب، `booklets` ملازم، `summaries` ملخصات، `lessons` دروس، `chapters` فصول، `files` ملفات.
- `url`: رابط كامل، أو مسار ملف داخل المشروع مثل `assets/files/physics-1.pdf`.

لإضافة نوع جديد أضفه إلى `types`، فيظهر تبويبه في كل الصفوف.

ارفع فقط ما تملك حق نشره.

## إضافة صف أو مادة

في `data/catalog.json`:

- مادة جديدة: أضفها إلى `subjects`. ولمنحها عالماً ثلاثي الأبعاد أضف مشهداً في `js/scenes/subjects.js`.
- صف جديد: أضف عنصراً إلى `grades` مع `stage` و`bank` وقائمة `subjects`.

## الأسئلة

بنوك الأسئلة في `data/quizzes/`. **الإجابة الصحيحة هي الأولى دائماً**، والموقع يخلط الترتيب عند العرض:

```json
{ "q": "نص السؤال", "a": ["الصحيحة", "خطأ", "خطأ", "خطأ"] }
```

صفوف المستوى الواحد تتشارك حالياً بنكاً واحداً. لإعطاء صف بنكه الخاص في مادة أضف داخل عنصر الصف:

```json
"quizzes": { "physics": "quizzes/s6-sci-physics.json" }
```

وصيغة الملف:

```json
{ "schema": 1, "status": "practice", "label": "أسئلة تدريبية من إعداد المنصة", "questions": [] }
```

لا تستخدم `"status": "official"` إلا لأسئلة وزارية فعلية، مع رابط المصدر في `source`.

## رمز التقدم المرسل إلى البوت

مثال: `v1-s6-sci-physics-3of5-ABAAC`

- `v1`: إصدار الصيغة.
- `s6-sci`: الصف. `physics`: المادة.
- `3of5`: ثلاث إجابات صحيحة من خمس.
- `ABAAC`: اختيار الطالب لكل سؤال حسب الترتيب الأصلي في ملف الأسئلة. `A` هي الصحيحة دائماً.

طول الرمز لا يتجاوز 64 محرفاً، وهو حد `start` في تيليجرام.

## القبولات

عند صدور حدود سنة جديدة نزّل ملفات PDF من موقع الوزارة، ثم:

```bash
pip install pdfplumber beautifulsoup4
python scripts/import_admissions.py cutoffs --year 2027-2028 --published 2027-10-15 \
  --general general.pdf --general-url "رابط الملف" --gifted gifted.pdf --gifted-url "رابط الملف"
```

يتوقف السكربت إذا وجد تسلسلاً ناقصاً أو معدلاً لا يطابق المجموع. لا تُدخل أي حد أدنى يدوياً بلا مصدر.

## النتائج

في `data/results.json` لكل صف وسنة ودور حالة ومصدر. إذا لم تُنشر النتيجة اترك `"status": "pending"` مع رسالة واضحة.

إذا حُذفت ملفات أرشيف من مصدرها أضف `"expired": true` إلى الدور، فيعرض الموقع توضيحاً بدل روابط معطلة. أزل السطر عند توفر روابط جديدة.

## الأخبار

تُجلب كل 30 دقيقة من القناة الرسمية. إذا تعذر الوصول إلى تيليجرام يبقى آخر `news.json` سليم ويستمر النشر.

## تحديث Three.js

```bash
npm i three esbuild
npx esbuild scripts/vendor-three-entry.js --bundle --minify --format=esm --outfile=vendor/three.bundle.min.js
```
