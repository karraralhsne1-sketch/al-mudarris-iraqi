#!/usr/bin/env python3
"""يحدّث news.json من مصدرين: القناة الرسمية لوزارة التربية، وخلاصات RSS المفتوحة لوكالات أنباء عراقية.

أخبار الوكالات تُفلتر لتبقى أخبار التربية والتعليم فقط، ويُحفظ منها العنوان ومقتطف قصير ورابط الخبر الأصلي.
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from typing import Any

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "news.json"
STATUS = ROOT / "content" / "news-status.json"  # يُنشر مع الموقع ولا يُحفظ في المستودع
CHANNEL = "Educationiq"
CHANNEL_URL = "https://t.me/Educationiq"
PUBLIC_PREVIEW_URL = f"https://t.me/s/{CHANNEL}"
MAX_ITEMS = 24
STALE_DAYS = 7
USER_AGENT = "ShidHaylakNewsSync/1.0"

# خلاصات منشورة للعموم. تعطل أي واحدة لا يوقف البقية، وحالتها تظهر في لوحة الإدارة.
FEEDS = [
    ("ina", "وكالة الأنباء العراقية (واع)", ["https://ina.iq/ar/rss.xml"]),
    ("shafaq", "شفق نيوز", ["https://shafaq.com/rss/ar/%D9%85%D8%AC%D8%AA%D9%80%D9%85%D8%B9", "https://shafaq.com/rss/ar/"]),
    ("bt", "بغداد اليوم", ["https://baghdadtoday.news/rss"]),
    ("mada", "جريدة المدى", ["https://almadapaper.net/feed/"]),
]
TITLE_ONLY = {"shafaq"}  # خلاصتها تلصق بعض الكلمات في النص، فنكتفي بالعنوان السليم
PRESS_MAX, PRESS_DAYS = 30, 45

# خبر التعليم: الوزارة نفسها في العنوان، أو موضوع دراسي مع ذكر الوزارة أو تعطيل الدوام
BODY = re.compile(r"(?:وزارة|وزير|وزيرة|مديريات|مديرية) (?:ال)?(?:تربية|تعليم)|التعليم العالي|هيئة الرأي")
LEAD = re.compile(r"^\W*(?:عاجل\W+)?(?:التربية|التعليم)(?=[\s:؛،.])")
TOPIC = re.compile(r"[اإ]متحان|الدور (?:الأول|الاول|الثاني|الثالث|التكميلي)|(?:السادس|الثالث|الخامس|الرابع) (?:الإعدادي|الاعدادي|المتوسط|متوسط|الابتدائي|العلمي|الأدبي|الادبي)|القبول (?:المركزي|الموازي|الجامعي)|قبول الطلبة|نصف السنة|العام الدراسي|المناهج|الكتب المدرسية|المدارس|المدرسي|الطلبة|طلبة|الطلاب|الجامعات")
HOLIDAY = re.compile(r"(?:تعط[يّ]?ل|عطلة|تعليق|تقليص|استئناف).*(?:المدارس|الدوام المدرسي|دوام الطلبة)|(?:المدارس|الدوام المدرسي).*(?:عطلة|تعطيل)|تعطيل الدوام الرسمي|عطلة رسمية")
SKIP = re.compile(r"القبض|اعتقال|مقتل|وفاة|انتحار|حريق|مخدرات|إيران|ايران|لبنان|سوريا|غزة|فلسطين|الأردن|مصر|تركيا|السعودية|أمريكا|واشنطن|ترامب|فرنسا|بريطانيا|ألمانيا|الصين|الكويت|دوري|كأس|منتخب|احتجاج|تظاهر")

def clean_text(value: str) -> str:
    value = re.sub(r"\s+", " ", value or "").strip()
    return value

def extract_image(node: Any) -> str | None:
    # Telegram uses CSS background-image for photo previews.
    photo = node.select_one(".tgme_widget_message_photo_wrap")
    if photo:
        style = photo.get("style", "")
        match = re.search(r"""background-image\s*:\s*url\(['"]?(.*?)['"]?\)""", style, re.I)
        if match and match.group(1).startswith("https://"):
            return match.group(1)
    image = node.select_one(".tgme_widget_message_photo img, .tgme_widget_message_video_thumb")
    if image:
        src = image.get("src") or image.get("data-src")
        if src and src.startswith("https://"):
            return src
    return None

def parse_channel_page(page_html: str) -> list[dict[str, Any]]:
    soup = BeautifulSoup(page_html, "html.parser")
    nodes = soup.select(".tgme_widget_message[data-post]")
    items: list[dict[str, Any]] = []
    seen: set[str] = set()

    for node in nodes:
        post_ref = clean_text(node.get("data-post", ""))
        if not post_ref or "/" not in post_ref:
            continue
        post_id = post_ref.rsplit("/", 1)[-1]
        if post_id in seen:
            continue
        seen.add(post_id)

        text_node = node.select_one(".tgme_widget_message_text")
        if not text_node:
            continue
        text = clean_text(text_node.get_text(" ", strip=True))
        if len(text) < 12:
            continue

        # Keep the first sentence/line as a concise title; keep the complete text as excerpt.
        title = text.split("۔", 1)[0].split(". ", 1)[0].strip()
        if len(title) > 145:
            title = title[:142].rsplit(" ", 1)[0] + "…"
        excerpt = text if len(text) <= 340 else text[:337].rsplit(" ", 1)[0] + "…"

        time_node = node.select_one("time[datetime]")
        published_at = time_node.get("datetime") if time_node else None
        post_url = f"https://t.me/{CHANNEL}/{post_id}"
        image_url = extract_image(node)

        items.append({
            "id": post_id,
            "title": title or "خبر من وزارة التربية العراقية",
            "text": text,
            "excerpt": excerpt,
            "published_at": published_at,
            "url": post_url,
            "image": image_url,
            "source": "وزارة التربية العراقية — القناة الرسمية @Educationiq",
            "kind": "official",
        })

    return items

def fingerprint(text: str) -> str:
    """بصمة للنص بلا رموز أو روابط، لكشف إعادة نشر الخبر نفسه برقم منشور جديد."""
    text = re.sub(r"https?://\S+", "", text)
    return re.sub(r"[\W_]+", "", text)[:220]

def about_education(title: str, text: str) -> bool:
    if SKIP.search(title):
        return False
    if LEAD.search(title) or BODY.search(title) or HOLIDAY.search(title):
        return True
    return bool(TOPIC.search(title) and BODY.search(text))

def parse_feed(xml_text: str, key: str, name: str) -> tuple[list[dict[str, Any]], str | None]:
    """يعيد أخبار التعليم من خلاصة RSS، ومعها تاريخ أحدث خبر فيها أياً كان موضوعه."""
    root, items, newest = ET.fromstring(xml_text.strip()), [], None
    for node in root.iter("item"):
        get = lambda tag: (node.findtext(tag) or "").strip()
        link, title = get("link"), clean_text(BeautifulSoup(get("title"), "html.parser").get_text(" "))
        try:
            when = parsedate_to_datetime(get("pubDate")).astimezone(timezone.utc)
        except (TypeError, ValueError):
            continue
        newest = max(newest or when, when)
        if not link.startswith("https://") or len(title) < 12:
            continue
        body = BeautifulSoup(re.sub(r"<\?xml[^>]*>", "", get("description")), "html.parser")
        first = body.find("p")
        if first and len(first.get_text()) < 70 and re.match(rf"\s*{re.escape(name)}\s*[-–—]", first.get_text()):
            first.extract()  # سطر المصدر والمدينة
        text = re.sub(r"\s*The post .*$", "", clean_text(body.get_text(" ")))
        if not about_education(title, text):
            continue
        media = node.find("enclosure")
        image = media.get("url", "") if media is not None and "image" in (media.get("type") or "") else ""
        excerpt = "" if key in TITLE_ONLY else text if len(text) <= 280 else text[:277].rsplit(" ", 1)[0] + "…"
        items.append({
            "id": f"{key}-{hashlib.sha1(link.encode()).hexdigest()[:10]}", "title": title, "text": excerpt or title, "excerpt": excerpt,
            "published_at": when.isoformat(timespec="seconds"), "url": link, "image": image if image.startswith("https://") else None, "source": name, "kind": "press",
        })
    return items, newest.isoformat(timespec="seconds") if newest else None

def words(title: str) -> set[str]:
    return {re.sub(r"^(?:و|ب|ل)?ال", "", w) for w in re.findall(r"\w{3,}", title)}

def merge_press(*groups: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """يدمج أخبار الوكالات، ويبقي نسخة واحدة إذا نشرت وكالتان الخبر نفسه في يومين متقاربين."""
    limit, by_id, result = datetime.now(timezone.utc) - timedelta(days=PRESS_DAYS), {}, []
    for group in groups:
        for item in group:
            by_id.setdefault(item["id"], item)
    for item in sorted(by_id.values(), key=lambda i: i["published_at"], reverse=True):
        when, mine = datetime.fromisoformat(item["published_at"]), words(item["title"])
        if when < limit:
            continue
        same = lambda o: abs(datetime.fromisoformat(o["published_at"]) - when) < timedelta(days=2) and len(mine & words(o["title"])) >= 0.6 * max(1, min(len(mine), len(words(o["title"]))))
        if not any(same(o) for o in result):
            result.append(item)
    return result[:PRESS_MAX]

def merge_items(*groups: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """يدمج الدفعات: الأحدث أولاً، بلا تكرار بالرقم أو بالنص. الدفعة الأولى لها الأولوية."""
    by_id: dict[str, dict[str, Any]] = {}
    for group in groups:
        for item in group:
            if str(item.get("id", "")).isdigit() and item.get("text"):
                by_id.setdefault(str(item["id"]), item)
    result, seen = [], set()
    for item in sorted(by_id.values(), key=lambda i: int(i["id"]), reverse=True):
        mark = fingerprint(item["text"])
        if mark in seen:
            continue
        seen.add(mark)
        result.append(item)
    return result[:MAX_ITEMS]

def download(url: str) -> str:
    headers = {"User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml", "Accept-Language": "ar,en;q=0.8"}
    for attempt in range(3):
        try:
            response = requests.get(url, headers=headers, timeout=(10, 25))
            response.raise_for_status()
            response.encoding = "utf-8"
            return response.text
        except requests.RequestException:
            if attempt == 2:
                raise
            time.sleep(2 * (attempt + 1))
    raise RuntimeError("unreachable")

def write_status(ok: bool, items: list[dict[str, Any]], error: str = "", sources: list[dict[str, Any]] | None = None) -> None:
    """يسجل وقت الفحص وتاريخ آخر منشور فعلي للوزارة، وحالة كل مصدر على حدة، وينبّه عند توقف المنشورات."""
    now = datetime.now(timezone.utc)
    dates = [i["published_at"] for i in items if i.get("published_at") and i.get("kind", "official") == "official"]
    latest = max(dates, key=datetime.fromisoformat) if dates else None
    age = (now - datetime.fromisoformat(latest)).days if latest else None
    stale = age is None or age >= STALE_DAYS
    STATUS.parent.mkdir(parents=True, exist_ok=True)
    STATUS.write_text(json.dumps({"schema": 1, "ok": ok, "checked_at": now.isoformat(timespec="seconds"), "latest_published_at": latest, "age_days": age, "stale": stale, "error": error[:200], "sources": sources or []}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if not ok:
        print(f"::warning title=News sync failed::{error[:200]}")
    if stale:
        print(f"::warning title=No new Ministry posts::Latest post is {age} days old ({latest}). The official channel may have stopped publishing.")

def saved_items() -> list[dict[str, Any]]:
    try:
        return json.loads(OUTPUT.read_text(encoding="utf-8")).get("items") or []
    except (OSError, ValueError):
        return []

def fetch_official(old: list[dict[str, Any]]) -> list[dict[str, Any]]:
    fresh = parse_channel_page(download(PUBLIC_PREVIEW_URL))
    if fresh and len(fresh) < MAX_ITEMS:  # صفحة أقدم لإكمال القائمة
        oldest = min(int(i["id"]) for i in fresh)
        try:
            fresh += parse_channel_page(download(f"{PUBLIC_PREVIEW_URL}?before={oldest}"))
        except requests.RequestException as exc:
            print(f"Older page skipped: {exc}", file=sys.stderr)
    if not fresh:
        raise RuntimeError("Telegram returned no parseable public posts")
    return merge_items(fresh, old)

def main() -> int:
    old = saved_items()
    if OUTPUT.exists() and not old:
        print("news.json is unreadable or empty; rebuilding it.", file=sys.stderr)
    old_official, old_press = [{**i, "kind": "official"} for i in old if i.get("kind", "official") == "official"], [i for i in old if i.get("kind") == "press"]

    sources, error = [], ""
    try:
        official, ok = fetch_official(old_official), True
    except Exception as exc:  # يبقى آخر ما حُفظ من القناة، وتستمر بقية المصادر
        official, ok, error = old_official, False, f"{type(exc).__name__}: {exc}"
    sources.append({"id": "official", "name": f"قناة الوزارة @{CHANNEL}", "ok": ok, "latest": official[0]["published_at"] if official else None, "error": error[:160]})

    groups = []
    for key, name, urls in FEEDS:
        try:
            pages = [parse_feed(download(url), key, name) for url in urls]
            groups += [found for found, _ in pages]
            sources.append({"id": key, "name": name, "ok": True, "latest": max((n for _, n in pages if n), default=None), "error": ""})
        except Exception as exc:
            sources.append({"id": key, "name": name, "ok": False, "latest": None, "error": f"{type(exc).__name__}: {exc}"[:160]})
            print(f"::warning title=Feed skipped::{name}: {exc}"[:300])
    press = merge_press(*groups, [i for i in old_press if not SKIP.search(i["title"])])

    items = sorted(official + press, key=lambda i: datetime.fromisoformat(i.get("published_at") or "1970-01-01T00:00:00+00:00"), reverse=True)
    write_status(ok, items, error, sources)
    if not any(s["ok"] for s in sources):
        raise RuntimeError("كل مصادر الأخبار تعذر الوصول إليها. بقي آخر news.json سليم.")
    data = {"channel": f"@{CHANNEL}", "channel_url": CHANNEL_URL, "fetched_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "items": items, "status": "ok"}

    tmp = OUTPUT.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    json.loads(tmp.read_text(encoding="utf-8"))  # لا نستبدل الملف إلا بـ JSON سليم

    # روابط صور تيليجرام تتغير في كل طلب؛ لا نعدّها خبراً جديداً.
    strip = lambda rows: [{k: v for k, v in r.items() if k != "image"} for r in rows]
    if strip(old) == strip(items):
        tmp.unlink(missing_ok=True)
        print(f"No new posts. Keeping {len(items)} existing items.")
        return 0

    tmp.replace(OUTPUT)
    print(f"Updated news.json: {len(official)} ministry posts, {len(press)} press items.")
    return 0

if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"News sync failed: {exc}", file=sys.stderr)
        raise
