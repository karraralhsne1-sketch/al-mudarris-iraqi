#!/usr/bin/env python3
"""Refresh a static JSON news feed from the public preview of Iraq's official Ministry of Education Telegram channel."""
from __future__ import annotations

import json
import re
import sys
import time
from datetime import datetime, timezone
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
        })

    return items

def fingerprint(text: str) -> str:
    """بصمة للنص بلا رموز أو روابط، لكشف إعادة نشر الخبر نفسه برقم منشور جديد."""
    text = re.sub(r"https?://\S+", "", text)
    return re.sub(r"[\W_]+", "", text)[:220]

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

def write_status(ok: bool, items: list[dict[str, Any]], error: str = "") -> None:
    """يسجل وقت الفحص وتاريخ آخر منشور فعلي، كلٌّ على حدة، وينبّه عند توقف المنشورات."""
    now = datetime.now(timezone.utc)
    dates = [d for d in (i.get("published_at") for i in items) if d]
    latest = max(dates, key=datetime.fromisoformat) if dates else None
    age = (now - datetime.fromisoformat(latest)).days if latest else None
    stale = age is None or age >= STALE_DAYS
    STATUS.parent.mkdir(parents=True, exist_ok=True)
    STATUS.write_text(json.dumps({"schema": 1, "ok": ok, "checked_at": now.isoformat(timespec="seconds"), "latest_published_at": latest, "age_days": age, "stale": stale, "error": error[:200]}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if not ok:
        print(f"::warning title=News sync failed::{error[:200]}")
    if stale:
        print(f"::warning title=No new Ministry posts::Latest post is {age} days old ({latest}). The official channel may have stopped publishing.")

def saved_items() -> list[dict[str, Any]]:
    try:
        return json.loads(OUTPUT.read_text(encoding="utf-8")).get("items") or []
    except (OSError, ValueError):
        return []

def main() -> int:
    old_data = None
    if OUTPUT.exists():
        try:
            old_data = json.loads(OUTPUT.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            print("news.json is unreadable; rebuilding it.", file=sys.stderr)

    fresh = parse_channel_page(download(PUBLIC_PREVIEW_URL))
    if fresh and len(fresh) < MAX_ITEMS:  # صفحة أقدم لإكمال القائمة
        oldest = min(int(i["id"]) for i in fresh)
        try:
            fresh += parse_channel_page(download(f"{PUBLIC_PREVIEW_URL}?before={oldest}"))
        except requests.RequestException as exc:
            print(f"Older page skipped: {exc}", file=sys.stderr)
    items = merge_items(fresh, (old_data or {}).get("items") or []) if fresh else []
    if not items:
        raise RuntimeError("Telegram returned no parseable public posts; preserving the existing news.json.")

    write_status(True, items)
    data = {
        "channel": f"@{CHANNEL}",
        "channel_url": CHANNEL_URL,
        "fetched_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "items": items,
        "status": "ok",
    }

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    tmp = OUTPUT.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    json.loads(tmp.read_text(encoding="utf-8"))  # لا نستبدل الملف إلا بـ JSON سليم

    # روابط صور تيليجرام تتغير في كل طلب؛ لا نعدّها خبراً جديداً.
    strip = lambda rows: [{k: v for k, v in r.items() if k != "image"} for r in rows]
    if old_data and strip(old_data.get("items") or []) == strip(items):
        tmp.unlink(missing_ok=True)
        print(f"No new Ministry posts. Keeping {len(items)} existing items.")
        return 0

    tmp.replace(OUTPUT)
    print(f"Updated news.json with {len(items)} public Ministry posts.")
    return 0

if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"News sync failed: {exc}", file=sys.stderr)
        write_status(False, saved_items(), f"{type(exc).__name__}: {exc}")
        raise
