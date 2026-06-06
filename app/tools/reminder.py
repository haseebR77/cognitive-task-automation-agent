"""Reminder tool — parses timed reminder requests and returns a schedulable payload."""

from __future__ import annotations

import json
import re
from datetime import datetime, timedelta, timezone


def _parse_delay_minutes(text: str) -> float:
    lower = text.lower()
    if m := re.search(r"(\d+(?:\.\d+)?)\s*(?:sec(?:ond)?s?)", lower):
        return max(1 / 60, float(m.group(1)) / 60)
    if m := re.search(r"(\d+)\s*(?:min(?:ute)?s?)", lower):
        return float(m.group(1))
    if re.search(r"half\s+(?:an?\s+)?hour", lower):
        return 30.0
    if m := re.search(r"(\d+)\s*hours?", lower):
        return float(m.group(1)) * 60
    if any(k in lower for k in ("soon", "asap", "right now")):
        return 1.0
    return 1.0


def _parse_message(text: str) -> str:
    patterns = [
        r"remind\s+me\s+(?:after|in)\s+.+?\s+(?:to|for)\s+(.+)",
        r"remind\s+me\s+(?:to|for)\s+(.+?)(?:\s+(?:in|after)\s+\d+|$)",
        r"(?:alert|notify)\s+me\s+(?:to|for)\s+(.+)",
        r"remind\s+me\s+(?:about\s+)?(.+)",
        r"set\s+a\s+reminder\s+(?:to|for)\s+(.+)",
    ]
    for pat in patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            msg = m.group(1).strip(" .?!,;")
            msg = re.sub(r"\s+(?:in|after)\s+\d+.*$", "", msg, flags=re.IGNORECASE).strip()
            if msg:
                return msg[:200]
    return "Your reminder"


def is_reminder_request(text: str) -> bool:
    lower = text.lower()
    return any(
        k in lower
        for k in (
            "remind me",
            "reminder",
            "alert me",
            "notify me",
            "set a reminder",
            "ping me",
        )
    )


def build_reminder_payload(user_input: str) -> dict:
    delay_minutes = max(1 / 60, min(1440.0, _parse_delay_minutes(user_input)))
    message = _parse_message(user_input)
    fire_at = datetime.now(timezone.utc) + timedelta(minutes=delay_minutes)
    return {
        "type": "reminder",
        "message": message,
        "delay_minutes": round(delay_minutes, 2),
        "delay_ms": int(delay_minutes * 60 * 1000),
        "fire_at": fire_at.isoformat(),
    }


def run_reminder(user_input: str) -> str:
    payload = build_reminder_payload(user_input)
    mins = payload["delay_minutes"]
    delay_label = (
        f"{int(mins * 60)} seconds"
        if mins < 1
        else f"{int(mins)} minute{'s' if mins != 1 else ''}"
        if mins == int(mins)
        else f"{mins:.1f} minutes"
    )
    fire_local = datetime.fromisoformat(payload["fire_at"]).strftime("%H:%M:%S")
    return (
        f"Reminder scheduled successfully.\n\n"
        f"Message: {payload['message']}\n"
        f"Delay: {delay_label}\n"
        f"Alert time (UTC): {fire_local}\n\n"
        f"REMINDER_PAYLOAD:{json.dumps(payload)}"
    )
