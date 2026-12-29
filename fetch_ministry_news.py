#!/usr/bin/env python3
"""Refresh a static JSON news feed from the public preview of Iraq's official Ministry of Education Telegram channel."""
from __future__ import annotations

import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "news.json"
CHANNEL = "Educationiq"
CHANNEL_URL = "https://t.me/Educationiq"
PUBLIC_PREVIEW_URL = f"https://t.me/s/{CHANNEL}"
MAX_ITEMS = 24
USER_AGENT = "ShidHaylakNewsSync/1.0 (+https://github.com/karraralhsne1-sketch/al-mudarris-iraqi)"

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

    # The public preview already orders messages newest first. Retain the newest posts.
    return items[:MAX_ITEMS]

def main() -> int:
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "ar,en;q=0.8",
    }
    response = requests.get(PUBLIC_PREVIEW_URL, headers=headers, timeout=(15, 35))
    response.raise_for_status()
    response.encoding = response.apparent_encoding or "utf-8"

    items = parse_channel_page(response.text)
    if not items:
        raise RuntimeError("Telegram returned no parseable public posts; preserving the existing news.json.")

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

    # Avoid unnecessary commits when the newest posts have not changed.
    old_data = None
    if OUTPUT.exists():
        try:
            old_data = json.loads(OUTPUT.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            old_data = None

    if old_data and old_data.get("items") == items:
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
        raise
