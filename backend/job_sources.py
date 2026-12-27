"""Collect job listings for the location a person wants.

Only public feeds that publish job JSON are used. A source that fails or
blocks the request is skipped. Results are cached by location for a short time.
"""

import html
import re
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

import requests

CACHE_SECONDS = 15 * 60
_cache = {}

HEADERS = {"User-Agent": "Roleflow/1.0 (job matching; public feeds)"}

COUNTRY_HINTS = {
    "california": ("united states", "usa", "us", "california"),
    "san francisco": ("united states", "usa", "california", "san francisco"),
    "los angeles": ("united states", "usa", "california", "los angeles"),
    "new york": ("united states", "usa", "new york"),
    "usa": ("united states", "usa", "us"),
    "united states": ("united states", "usa", "us"),
    "mumbai": ("india", "mumbai"),
    "ahmedabad": ("india", "ahmedabad", "gujarat"),
    "delhi": ("india", "delhi"),
    "bengaluru": ("india", "bengaluru", "bangalore"),
    "bangalore": ("india", "bengaluru", "bangalore"),
    "india": ("india",),
    "germany": ("germany", "deutschland"),
    "berlin": ("germany", "berlin"),
    "london": ("united kingdom", "uk", "london"),
    "uk": ("united kingdom", "uk"),
}

GEO_FOR_JOBICY = {
    "india": "india",
    "mumbai": "india",
    "ahmedabad": "india",
    "delhi": "india",
    "bengaluru": "india",
    "bangalore": "india",
    "california": "usa",
    "usa": "usa",
    "united states": "usa",
    "germany": "germany",
    "berlin": "germany",
    "uk": "uk",
    "london": "uk",
}

COUNTRY_FOR_HIMALAYAS = {
    "india": "IN",
    "mumbai": "IN",
    "ahmedabad": "IN",
    "delhi": "IN",
    "bengaluru": "IN",
    "bangalore": "IN",
    "california": "US",
    "usa": "US",
    "united states": "US",
    "germany": "DE",
    "berlin": "DE",
    "uk": "GB",
    "london": "GB",
}


def strip_html(text: str) -> str:
    text = html.unescape(re.sub(r"<[^>]+>", " ", text or ""))
    return re.sub(r"\s+", " ", text).strip()


def _norm(value) -> str:
    if isinstance(value, list):
        value = ", ".join(str(item) for item in value if item)
    return re.sub(r"\s+", " ", str(value or "")).strip()


def _get(url, params=None):
    response = requests.get(url, params=params, headers=HEADERS, timeout=8)
    response.raise_for_status()
    return response.json()


def _job(title, company, location, description, url, source, sector=""):
    title = _norm(title)
    if not title:
        return None
    description = strip_html(description)
    # Keep the full text here. The card excerpt is chosen later, after
    # company marketing at the start can be skipped.
    if len(description) > 8000:
        description = description[:8000].rsplit(" ", 1)[0]
    return {
        "title": title,
        "company_name": _norm(company) or "Company not listed",
        "location": _norm(location) or "Location not listed",
        "description": description,
        "url": _norm(url),
        "source": source,
        "sector": _norm(sector),
        "tags": [],
    }


def from_himalayas(preferred: str, query: str):
    params = {"q": query or preferred}
    country = COUNTRY_FOR_HIMALAYAS.get(preferred.lower())
    if country:
        params["country"] = country
    data = _get("https://himalayas.app/jobs/api/search", params)
    jobs = []
    for item in data.get("jobs") or []:
        jobs.append(_job(
            item.get("title"),
            item.get("companyName"),
            item.get("locationRestrictions"),
            item.get("description") or item.get("excerpt"),
            item.get("applicationLink") or item.get("guid"),
            "Himalayas",
            item.get("categories"),
        ))
    return [job for job in jobs if job]


def from_jobicy(preferred: str):
    params = {"count": 50}
    geo = GEO_FOR_JOBICY.get(preferred.lower())
    if geo:
        params["geo"] = geo
    data = _get("https://jobicy.com/api/v2/remote-jobs", params)
    jobs = []
    for item in data.get("jobs") or []:
        jobs.append(_job(
            item.get("jobTitle"),
            item.get("companyName"),
            item.get("jobGeo"),
            item.get("jobDescription") or item.get("jobExcerpt"),
            item.get("url"),
            "Jobicy",
            item.get("jobIndustry"),
        ))
    return [job for job in jobs if job]


def from_remotive():
    data = _get("https://remotive.com/api/remote-jobs")
    jobs = []
    for item in data.get("jobs") or []:
        jobs.append(_job(
            item.get("title"),
            item.get("company_name"),
            item.get("candidate_required_location"),
            item.get("description"),
            item.get("url"),
            "Remotive",
            item.get("category"),
        ))
    return [job for job in jobs if job]


def from_remoteok():
    data = _get("https://remoteok.com/api")
    jobs = []
    for item in data[1:] if isinstance(data, list) else []:
        jobs.append(_job(
            item.get("position"),
            item.get("company"),
            item.get("location"),
            item.get("description"),
            item.get("url"),
            "Remote OK",
            item.get("tags"),
        ))
    return [job for job in jobs if job]


def from_arbeitnow():
    jobs = []
    for page in (1, 2):
        data = _get("https://www.arbeitnow.com/api/job-board-api", {"page": page})
        for item in data.get("data") or []:
            jobs.append(_job(
                item.get("title"),
                item.get("company_name"),
                item.get("location"),
                item.get("description"),
                item.get("url"),
                "Arbeitnow",
                item.get("tags"),
            ))
    return [job for job in jobs if job]



def from_employalert(preferred: str, sector: str = ""):
    """India city listings from the public EmployAlert jobs API.

    The API is free and read-only, with no key. Agency listings are recruited
    by EmployAlert for a confidential client, so the company is that label.
    """
    preferred = (preferred or "").strip()
    if not preferred or preferred.lower() in ("remote", "anywhere", "worldwide"):
        return []
    jobs = []
    page = 1
    while page <= 3:
        # Search the city itself. A sector word can miss a nearby title,
        # such as "Accountant" when the resume says accounting.
        params = {"city": preferred, "per_page": 20, "page": page}
        data = _get("https://employalert.com/api/public/v1/jobs", params)
        for item in data.get("results") or []:
            loc = item.get("location") or {}
            if isinstance(loc, dict):
                country = str(loc.get("country") or "")
                if country and country.lower() != "india":
                    continue
                location = ", ".join(
                    part for part in (loc.get("city"), loc.get("state"), country) if part
                )
            else:
                location = _norm(loc)
            hiring = item.get("hiring") or {}
            company = hiring.get("display") or hiring.get("name") or "EmployAlert"
            description = item.get("summary") or ""
            experience = item.get("experience") or {}
            if experience.get("label"):
                description = (description + " Experience: " + experience["label"] + ".").strip()
            jobs.append(_job(
                item.get("title"),
                company,
                location,
                description,
                item.get("url") or item.get("apply_url"),
                "EmployAlert",
                item.get("category"),
            ))
        if not data.get("has_more"):
            break
        page += 1
    return [job for job in jobs if job]


def location_terms(preferred: str):
    key = preferred.lower().strip()
    terms = {key}
    terms.update(COUNTRY_HINTS.get(key, ()))
    for part in re.split(r"[,/]", key):
        part = part.strip()
        if part:
            terms.add(part)
            terms.update(COUNTRY_HINTS.get(part, ()))
    return {term for term in terms if term}


def matches_location(job: dict, preferred: str) -> bool:
    preferred = (preferred or "").strip()
    if not preferred:
        return False
    blob = f"{job.get('location', '')} {job.get('title', '')}".lower()
    if preferred.lower() in ("remote", "anywhere", "worldwide"):
        description = str(job.get("description") or "").lower()
        stated_remote = "location: remote" in description or "100% remote" in description or "fully remote" in description
        return "remote" in blob or "worldwide" in blob or "anywhere" in blob or stated_remote or not job.get("location")
    terms = location_terms(preferred)
    if any(re.search(r"\b" + re.escape(term) + r"\b", blob) for term in terms):
        return True
    # A worldwide remote role can be done from the preferred place.
    if "worldwide" in blob or "anywhere" in blob:
        return True
    return False


def location_rank(job: dict, preferred: str) -> int:
    blob = f"{job.get('location', '')} {job.get('title', '')}".lower()
    preferred_key = preferred.lower().strip()
    if preferred_key and preferred_key in blob:
        return 3
    terms = location_terms(preferred)
    if any(re.search(r"\b" + re.escape(term) + r"\b", blob) for term in terms):
        return 2
    return 0


def _dedupe_title(title: str) -> str:
    title = re.sub(r"^(?:public:|job template:)\s*", "", title or "", flags=re.I)
    return re.sub(r"\s+", " ", title).strip().lower()


def _dedupe(jobs):
    seen = set()
    unique = []
    for job in jobs:
        key = (_dedupe_title(job["title"]), job["company_name"].lower())
        if key in seen:
            continue
        seen.add(key)
        unique.append(job)
    return unique


def collect_jobs(preferred: str, resume_hint: str = ""):
    preferred = (preferred or "").strip()
    cache_key = preferred.lower() + "|" + (resume_hint or "").lower()[:180]
    cached = _cache.get(cache_key)
    if cached and time.time() - cached[0] < CACHE_SECONDS:
        return cached[1], cached[2]

    lower = (resume_hint or "").lower()
    skill_words = [
        skill for skill in (
            "biotechnology", "pharmacy", "nursing", "nurse", "finance", "banking",
            "accounting", "marketing", "engineering", "python", "research",
        )
        if skill in lower
    ]
    sector = skill_words[0] if skill_words else ""
    if preferred.lower() in ("remote", "anywhere", "worldwide") and sector:
        query = sector
    else:
        query = f"{preferred} {sector}".strip()

    tasks = {
        "Himalayas": lambda: from_himalayas(preferred, preferred),
        "Himalayas profile": lambda: from_himalayas(preferred, query),
        "Himalayas sector": lambda: from_himalayas(preferred, sector or preferred),
        "Jobicy": lambda: from_jobicy(preferred),
        "Remotive": from_remotive,
        "Remote OK": from_remoteok,
        "Arbeitnow": from_arbeitnow,
        "EmployAlert": lambda: from_employalert(preferred, sector),
    }
    collected = []
    used = []
    skipped = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = {pool.submit(fn): name for name, fn in tasks.items()}
        for future in as_completed(futures):
            name = futures[future]
            try:
                jobs = future.result()
                collected.extend(jobs)
                used.append(name)
            except Exception:
                skipped.append(name)

    matched = [job for job in _dedupe(collected) if matches_location(job, preferred)]
    matched.sort(key=lambda job: location_rank(job, preferred), reverse=True)
    report = {"sources_used": sorted(set(used)), "sources_skipped": sorted(set(skipped))}
    _cache[cache_key] = (time.time(), matched, report)
    return matched, report
