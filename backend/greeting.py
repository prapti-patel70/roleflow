"""Greeting for the visitor's own local time.

The job location a person wants is separate. This only decides morning,
afternoon, or evening for the place they are visiting from.
"""

import ipaddress
from datetime import datetime
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import requests


def greeting_for_hour(hour: int) -> str:
    if hour < 12:
        return "Good morning"
    if hour < 17:
        return "Good afternoon"
    return "Good evening"


def _public_ip(ip: str) -> bool:
    try:
        parsed = ipaddress.ip_address(ip)
    except ValueError:
        return False
    return not (parsed.is_private or parsed.is_loopback or parsed.is_reserved or parsed.is_link_local)


def client_ip(request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        first = forwarded.split(",")[0].strip()
        if first:
            return first
    real = request.headers.get("x-real-ip", "").strip()
    if real:
        return real
    if request.client and request.client.host:
        return request.client.host
    return ""


def timezone_from_ip(ip: str) -> str:
    if not _public_ip(ip):
        return ""
    try:
        response = requests.get(f"https://ipwho.is/{ip}", timeout=3)
        data = response.json()
    except Exception:
        return ""
    if not data.get("success"):
        return ""
    zone = data.get("timezone") or {}
    if isinstance(zone, dict):
        return str(zone.get("id") or "")
    return ""


# Some browsers still send older timezone names that this server's zone data does not list.
TIMEZONE_ALIASES = {
    "Asia/Calcutta": "Asia/Kolkata",
    "Asia/Saigon": "Asia/Ho_Chi_Minh",
    "Asia/Rangoon": "Asia/Yangon",
    "Asia/Katmandu": "Asia/Kathmandu",
    "Europe/Kiev": "Europe/Kyiv",
}


def hour_in_timezone(name: str):
    if not name:
        return None
    name = TIMEZONE_ALIASES.get(name, name)
    try:
        return datetime.now(ZoneInfo(name)).hour
    except (ZoneInfoNotFoundError, Exception):
        return None


def resolve_greeting(request, browser_timezone: str = "") -> dict:
    ip = client_ip(request)
    ip_zone = timezone_from_ip(ip)
    hour = hour_in_timezone(ip_zone)
    source = "ip"
    zone = ip_zone
    if hour is None:
        hour = hour_in_timezone(browser_timezone)
        source = "browser"
        zone = browser_timezone
    if hour is None:
        hour = datetime.now().hour
        source = "server"
        zone = ""
    return {
        "greeting": greeting_for_hour(hour),
        "hour": hour,
        "timezone": zone,
        "source": source,
    }
