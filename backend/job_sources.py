"""Collect job listings for the location a person wants.

Only public feeds that publish job JSON are used. A source that fails or
blocks the request is skipped. Results are cached by location for a short time.
"""

import html
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

import requests

from matching import FIELDS, resume_field
from places import COUNTRIES, Place, fold, place_fit, resolve_place

CACHE_SECONDS = 60 * 60
CACHE_LIMIT = 300
_cache = {}
_feed_cache = {}
_feed_locks = {}
_feed_guard = threading.Lock()

HEADERS = {"User-Agent": "Roleflow/1.0 (job matching; +https://roleflow-kappa.vercel.app)"}

# How long one response is reused. Remotive asks for at most four reads a day.
FEED_SECONDS = {
    "remotive.com": 6 * 3600,
    "remoteok.com": 6 * 3600,
    "boards-api.greenhouse.io": 6 * 3600,
}

# Titles on these boards are remote jobs, even when the location is a country.
REMOTE_BOARDS = {"Himalayas", "Jobicy", "Remotive", "Remote OK"}


def strip_html(text: str) -> str:
    text = html.unescape(re.sub(r"<[^>]+>", " ", text or ""))
    return re.sub(r"\s+", " ", text).strip()


def _norm(value) -> str:
    if isinstance(value, list):
        value = ", ".join(str(item) for item in value if item)
    return re.sub(r"\s+", " ", str(value or "")).strip()


def _get(url, params=None):
    """Read JSON once and reuse it. Two people searching together share one read."""
    key = url + "?" + "&".join(f"{k}={v}" for k, v in sorted((params or {}).items()))
    host = url.split("/")[2]
    with _feed_guard:
        lock = _feed_locks.setdefault(key, threading.Lock())
    with lock:
        hit = _feed_cache.get(key)
        if hit and time.time() - hit[0] < FEED_SECONDS.get(host, CACHE_SECONDS):
            return hit[1]
        response = requests.get(url, params=params, headers=HEADERS, timeout=8)
        response.raise_for_status()
        data = response.json()
        with _feed_guard:
            if len(_feed_cache) >= CACHE_LIMIT:
                for old in sorted(_feed_cache, key=lambda k: _feed_cache[k][0])[:CACHE_LIMIT // 4]:
                    _feed_cache.pop(old, None)
                    _feed_locks.pop(old, None)
            _feed_cache[key] = (time.time(), data)
        return data


def _job(title, company, location, description, url, source, sector="", country_code="", remote=None, role_id=""):
    title = _norm(title)
    if not title or re.search(r"training environment|sandbox account", _norm(company), re.I):
        return None
    description = strip_html(description)
    # Keep the full text here. The card excerpt is chosen later, after
    # company marketing at the start can be skipped.
    if len(description) > 8000:
        description = description[:8000].rsplit(" ", 1)[0]
    return {
        "title": title,
        "company_name": _norm(company) or "Company not listed",
        "location": _norm(location) or "",
        "description": description,
        "url": _norm(url),
        "source": source,
        "sector": _norm(sector),
        "tags": [],
        "country_code": country_code if country_code in COUNTRIES else "",
        "remote": source in REMOTE_BOARDS if remote is None else bool(remote),
        "role_id": role_id,
    }


def from_himalayas(place: Place, query: str):
    params = {"q": query}
    if place.country:
        params["country"] = place.country
    data = _get("https://himalayas.app/jobs/api/search", params)
    jobs = []
    for item in data.get("jobs") or []:
        jobs.append(_job(
            item.get("title"),
            item.get("companyName"),
            # No restriction means the job is open everywhere.
            item.get("locationRestrictions") or "Worldwide",
            item.get("description") or item.get("excerpt"),
            item.get("applicationLink") or item.get("guid"),
            "Himalayas",
            item.get("categories"),
        ))
    return [job for job in jobs if job]


def from_jobicy(place: Place):
    params = {"count": 50}
    if place.country:
        known = _get("https://jobicy.com/api/v2/remote-jobs", {"get": "locations"}).get("locations") or []
        names = {fold(row.get("geoName")): row.get("geoSlug") for row in known}
        slug = names.get(fold(place.country_name)) or {"US": "usa", "GB": "uk"}.get(place.country)
        if slug and slug in names.values():
            params["geo"] = slug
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



def _from_india_board(place: Place, url: str, source: str):
    """City listings from the documented public jobs API these two boards share."""
    if place.country != "IN" or place.kind != "city":
        return []
    jobs = []
    for page in (1, 2, 3):
        data = _get(url, {"city": place.name, "per_page": 20, "page": page})
        for item in data.get("results") or []:
            loc = item.get("location") or {}
            if isinstance(loc, dict):
                location = ", ".join(part for part in (loc.get("city"), loc.get("state"), loc.get("country")) if part)
            else:
                location = _norm(loc)
            hiring = item.get("hiring") or {}
            description = item.get("summary") or ""
            experience = item.get("experience") or {}
            if isinstance(experience, dict) and experience.get("label"):
                description = (description + " Experience: " + experience["label"] + ".").strip()
            jobs.append(_job(
                item.get("title"),
                hiring.get("display") or hiring.get("name") or source,
                location,
                description,
                item.get("url") or item.get("apply_url"),
                source,
                item.get("category"),
            ))
        if not data.get("has_more"):
            break
    return [job for job in jobs if job]


def from_employalert(place: Place):
    return _from_india_board(place, "https://employalert.com/api/public/v1/jobs", "EmployAlert")


def from_workerstown(place: Place):
    return _from_india_board(place, "https://workerstown.com/api/public/v1/jobs", "Workers Town")


PARLEL = "https://api.parlel.com/api/public"
PARLEL_PAGES = 3


def _parlel_pages(params, pages):
    """Read up to `pages` pages. Returns the rows and whether more were left."""
    rows, cursor = [], ""
    for _ in range(pages):
        data = _get(PARLEL + "/roles", {**params, "limit": 60, **({"cursor": cursor} if cursor else {})})
        rows += data.get("items") or []
        cursor = data.get("next_cursor") or ""
        if not cursor:
            break
    return rows, bool(cursor)


def from_parlel(place: Place, field: str = ""):
    """Open roles from the public Parlel jobs API, which covers employers worldwide.

    Its location and title filters are substrings, so every spelling is asked
    for. The place is checked again in collect_jobs. Without a key Parlel allows
    50 reads a minute, so the field words are used only when a place has more
    listings than the first pages hold.
    """
    queries = FIELDS[field]["queries"] if field else [""]
    if place.kind in ("remote", "continent"):
        filters = [{"remote": "remote"}]
    else:
        filters = [{"location": name, **({"remote": "remote"} if place.remote else {})} for name in place.spellings()]
    rows, failed = {}, None
    for base in filters:
        try:
            found, more = _parlel_pages(base, PARLEL_PAGES if place.kind == "city" else 1)
            if more:
                for query in queries:
                    found += _parlel_pages({**base, "q": query}, 1)[0] if query else []
            rows.update((item.get("id"), item) for item in found)
        except Exception as error:
            # Keep what was read. A refusal is not retried.
            failed = error
            break
    if failed and not rows:
        raise failed
    jobs = []
    for item in rows.values():
        company = item.get("company") or {}
        jobs.append(_job(
            item.get("title"),
            company.get("name") if isinstance(company, dict) else company,
            item.get("location"),
            item.get("description") or "",
            item.get("apply_url") or item.get("role_url"),
            "Parlel",
            "",
            country_code=str(item.get("address_country") or "").upper(),
            remote=str(item.get("remote") or "").lower() == "remote",
            role_id=item.get("id") or "",
        ))
    return [job for job in jobs if job]


def add_parlel_details(jobs, limit=12):
    """Fill descriptions and company lines that Parlel publishes. Blanks stay blank."""
    def fill(job):
        try:
            if not job["description"]:
                detail = _get(f"{PARLEL}/roles/{job['role_id']}")
                job["description"] = strip_html(detail.get("description") or "")[:8000]
                job["url"] = detail.get("apply_url") or job["url"]
                job["company_about"] = (detail.get("company") or {}).get("tagline") or ""
            if not job["description"] and not job.get("company_about"):
                rows = _get(PARLEL + "/companies", {"q": job["company_name"], "limit": 5}).get("items") or []
                same = [r.get("tagline") for r in rows if fold(r.get("name")) == fold(job["company_name"]) and r.get("tagline")]
                job["company_about"] = same[0] if same else ""
        except Exception:
            pass

    todo = [job for job in jobs if job.get("role_id") and not job["description"] and "company_about" not in job][:limit]
    with ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(fill, todo))


GREENHOUSE_BOARDS = (
    "natera",
    "twistbioscience",
    "recursionpharmaceuticals",
    "ginkgobioworks",
    "veracyte",
    "generatebiomedicines",
    "genscript",
    "flatironhealth",
    "stripe",
    "databricks",
    "monzo",
    "n26",
    "hellofresh",
    "jumia",
    "moniepoint",
)


def from_greenhouse():
    """Published jobs from public Greenhouse boards. Reading needs no key."""
    def read(board):
        try:
            return board, _get(f"https://boards-api.greenhouse.io/v1/boards/{board}/jobs", {"content": "true"})
        except Exception:
            return board, None

    with ThreadPoolExecutor(max_workers=5) as pool:
        boards = list(pool.map(read, GREENHOUSE_BOARDS))
    if all(data is None for _, data in boards):
        raise RuntimeError("Greenhouse did not answer")
    jobs = []
    for board, data in boards:
        if data is None:
            continue
        for item in data.get("jobs") or []:
            location = ""
            loc = item.get("location")
            if isinstance(loc, dict):
                location = loc.get("name") or ""
            else:
                location = loc or ""
            description = html.unescape(item.get("content") or "")
            jobs.append(_job(
                item.get("title"),
                item.get("company_name") or board,
                location,
                description,
                item.get("absolute_url"),
                "Greenhouse",
                ", ".join(row.get("name") or "" for row in item.get("departments") or []),
                remote="remote" in location.lower(),
            ))
    return [job for job in jobs if job]


_MONTHS = {
    "jan": 1, "january": 1, "feb": 2, "february": 2, "mar": 3, "march": 3,
    "apr": 4, "april": 4, "may": 5, "jun": 6, "june": 6, "jul": 7, "july": 7,
    "aug": 8, "august": 8, "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10, "nov": 11, "november": 11, "dec": 12, "december": 12,
}


def _listing_expired(text: str) -> bool:
    """Skip a walk-in or deadline that is already past."""
    from datetime import date
    today = date.today()
    found = []
    pattern = re.compile(
        r"(?:walk-?in(?:\s+interview)?(?:\s+on)?|apply(?:\s+online)?\s+by|apply before|closes?(?:\s+on)?|deadline[:\s]+|last date[:\s]+)"
        r".{0,140}?"
        r"(\d{1,2})(?:st|nd|rd|th)?\s*(?:&|and|,)?\s*(?:\d{1,2}\s*)?"
        r"(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
        r"\s*,?\s*(\d{4})?",
        re.I,
    )
    for match in pattern.finditer(text or ""):
        day = int(match.group(1))
        month = _MONTHS.get(match.group(2).lower())
        year = int(match.group(3) or today.year)
        if not month:
            continue
        try:
            when = date(year, month, day)
        except ValueError:
            continue
        # A January date written without a year, seen in December, is next year.
        if not match.group(3) and when < today and (today - when).days > 180:
            try:
                when = date(year + 1, month, day)
            except ValueError:
                pass
        found.append(when)
    numeric = re.compile(
        r"(?:walk-?in(?:\s+interview)?(?:\s+on)?|apply(?:\s+online)?\s+by|apply before|closes?(?:\s+on)?|deadline[:\s]+|last date[:\s]+)"
        r".{0,140}?"
        r"(\d{1,2})[./-](\d{1,2})[./-](\d{4})",
        re.I,
    )
    for match in numeric.finditer(text or ""):
        day = int(match.group(1))
        month = int(match.group(2))
        year = int(match.group(3))
        try:
            found.append(date(year, month, day))
        except ValueError:
            continue
    if not found:
        return False
    return max(found) < today


def _post_location(title: str, text: str, preferred: str) -> str:
    match = re.search(r"Location:\s*([^.]{3,120})", text or "", re.I)
    if match:
        location = match.group(1).strip(" .")
        location = re.split(
            r"\s+(?:Employment Type|Work Mode|Work Model|Work Type|Work|Working Hours|About the Company|Category|Salary|Posted Date|Key Responsibilities|Reference Number|Department|Job Type|Reporting To|Experience)\b",
            location,
            maxsplit=1,
            flags=re.I,
        )[0]
        return location.strip(" .,")
    blob = f"{title} {text}"
    if re.search(r"\b" + re.escape(preferred) + r"\b", blob, re.I):
        return preferred
    return ""


def from_biotecnika(place: Place):
    """Life-science job posts from BioTecNika's public WordPress posts API."""
    remote = place.kind == "remote" or place.remote
    if place.country != "IN" and not remote:
        return []
    preferred = place.name
    jobs = []
    searches = ("remote", "work from home") if remote else (preferred,)
    for search in searches:
        # robots.txt on this site disallows addresses with page=, so read one page only.
        data = _get("https://www.biotecnika.org/wp-json/wp/v2/posts", {"search": search, "per_page": 100})
        if not isinstance(data, list):
            continue
        for item in data:
            title = html.unescape(re.sub(r"<[^>]+>", " ", (item.get("title") or {}).get("rendered") or ""))
            title = re.sub(r"\s+", " ", title).strip()
            content = html.unescape((item.get("content") or {}).get("rendered") or "")
            text = strip_html(content)
            blob = f"{title} {text}"
            lower_title = title.lower()
            if "biotecnika times" in lower_title or "admission" in lower_title or "scholarship" in lower_title:
                continue
            if remote:
                if re.search(r"\bremote\s*:\s*no\b", blob, re.I):
                    continue
                if re.search(r"\b(how to|roadmap|roles, skills|career)\b", title, re.I):
                    continue
                stated = bool(re.search(
                    r"\bremote\b",
                    title,
                    re.I,
                )) or bool(re.search(
                    r"Location:\s*Remote\b|\bremote position\b|\bthis remote\b|\bfully remote\b|\b100% remote\b|\bwork from home\b",
                    text,
                    re.I,
                ))
                if not stated:
                    continue
            elif not re.search(r"\b" + re.escape(preferred) + r"\b", blob, re.I):
                continue
            if _listing_expired(blob):
                continue
            location = _post_location(title, text, preferred)
            if remote:
                remote_loc = re.search(r"Location:\s*(Remote[^.]{0,60})", text, re.I)
                if remote_loc:
                    location = remote_loc.group(1).strip(" .,")
                    location = re.split(r"\s+(?:Position Type|Employment Type|Compensation|Job ID|Category|Work Mode)\b", location, maxsplit=1, flags=re.I)[0].strip(" .,")
                elif re.search(r"\bremote\b", title, re.I):
                    location = "Remote"
                else:
                    location = "Remote"
                if "remote" not in location.lower():
                    location = "Remote"
            if not location:
                continue
            company = "Company not named (posted on BioTecNika)"
            company_match = re.search(r"(?:Company|Organization|Organisation):\s*([^.]{2,80})", text)
            if company_match:
                company = company_match.group(1).strip()
            else:
                at_match = re.search(r"\bat\s+([A-Z][^|–-]{2,60})", title) or re.search(
                    r"((?:[A-Z][\w&.’'-]*\s){1,3})is (?:hiring|recruiting|looking)\b", re.sub(r"\b(?:Freshers?|Apply(?: Now| Online| Here)*)\b", "|", text))
                if at_match:
                    company = at_match.group(1).strip()
            company = re.split(r"\s+(?:Position Title|Position|Job Title|Location|Open Positions):", company, maxsplit=1, flags=re.I)[0].strip(" .,")
            position_match = re.search(
                r"(?:Position Title|Job Title|Position):\s*(.+?)(?=\s+(?:Location|Number of Posts|Employment Type|Company|Department|Reference|Function|Work Mode|Work Model|Field|Experience Required|Qualification|Reports To|Division|Duration|Mode|Start Date)\b|$)",
                text,
                re.I,
            )
            if position_match:
                position = re.sub(r"\s+", " ", position_match.group(1)).strip(" .,")
                field_match = re.search(r"\bField:\s*([A-Za-z][A-Za-z /-]{2,40})", text, re.I)
                if field_match and re.fullmatch(r"Officer|Executive|Associate|Trainee", position, re.I):
                    position = f"{field_match.group(1).strip()} {position}"
                if 3 <= len(position) <= 90 and not re.search(r"apply online|apply now|\|", position, re.I):
                    title = position
            if re.search(r"apply online|apply now|\|", title, re.I):
                named = re.search(r"position of\s+(.+?)(?=\s+in\s+|\.|,|$)", text, re.I)
                if named and 3 <= len(named.group(1).strip()) <= 90:
                    title = named.group(1).strip(" .,")
            links = re.findall(r'href="(https?://[^"]+)"', content)
            apply = ""
            for link in links:
                if "biotecnika.org" in link or "whatsapp" in link or "btnika" in link or "btnk.org" in link:
                    continue
                apply = html.unescape(link)
                break
            jobs.append(_job(
                title,
                company,
                location,
                text[:2500],
                apply or item.get("link"),
                "BioTecNika",
                "",
                country_code="" if remote else "IN",
                remote=remote,
            ))
    return [job for job in jobs if job]


OPEN_WORDS = re.compile(r"\b(?:worldwide|anywhere|global|any location)\b", re.I)


def location_level(job: dict, place: Place) -> int:
    """3 in the place, 2 in the same named state, 1 remote and open to it, 0 drop."""
    location = job.get("location") or ""
    open_everywhere = bool(OPEN_WORDS.search(location))
    if place.kind == "remote":
        if not job.get("remote") and "remote" not in f"{location} {job.get('title')}".lower():
            return 0
        if open_everywhere:
            return 3
        limited = place_fit_any(location, job)
        return 0 if limited else 2
    fit = place_fit(place, location, job.get("country_code") or "", job.get("title") or "")
    remote = job.get("remote") or "remote" in location.lower()
    if place.remote:
        return 0 if not remote else 3 if fit else 1 if open_everywhere else 0
    if remote:
        # A remote job is not located in a city. It can be open to a country.
        if place.kind in ("country", "continent"):
            return 1 if fit or open_everywhere else 0
        return fit if job.get("source") not in REMOTE_BOARDS else 0
    return fit


def place_fit_any(location: str, job: dict) -> bool:
    """True when a remote listing names a country, state or region it is limited to."""
    from places import listing_places
    if listing_places(location, job.get("country_code") or "") or listing_places(job.get("title") or ""):
        return True
    return bool(re.search(r"\b(?:europe|emea|apac|latam|asia|africa|americas?|us|eu)\b|\U0001F1EA\U0001F1FA", location, re.I))


def _dedupe_title(title: str) -> str:
    title = re.sub(r"^(?:public:|job template:)\s*", "", title or "", flags=re.I)
    return re.sub(r"\s+", " ", title).strip().lower()


def _dedupe(jobs):
    seen = set()
    unique = []
    for job in jobs:
        title_key = re.sub(r",?\s*as$", "", _dedupe_title(job["title"]))
        title_key = re.sub(r"[^a-z0-9]+", " ", title_key).strip()
        key = (title_key, job["company_name"].lower())
        if key in seen:
            continue
        seen.add(key)
        unique.append(job)
    return unique


def collect_jobs(place: Place, resume_text: str = ""):
    """Listings in the place, before the resume is compared. Returns (jobs, report)."""
    if isinstance(place, str):
        place = resolve_place(place)
    field = resume_field(resume_text)
    cache_key = (place.key, field)
    cached = _cache.get(cache_key)
    if cached and time.time() - cached[0] < CACHE_SECONDS:
        return [dict(job) for job in cached[1]], cached[2]

    words = {"life": ["biotechnology", "laboratory"], "health": ["healthcare", "nurse"], "teaching": ["teacher"]}.get(field, [field or "assistant"])
    tasks = {
        "Jobicy": lambda: from_jobicy(place),
        "Remotive": from_remotive,
        "Remote OK": from_remoteok,
        "Arbeitnow": from_arbeitnow,
        "Parlel": lambda: from_parlel(place, field),
        "Greenhouse": from_greenhouse,
    }
    for word in words:
        tasks["Himalayas " + word] = lambda word=word: from_himalayas(place, word)
    if place.country == "IN" and place.kind == "city" and not place.remote:
        tasks["EmployAlert"] = lambda: from_employalert(place)
        tasks["Workers Town"] = lambda: from_workerstown(place)
    if field == "life" and (place.country == "IN" or place.remote):
        tasks["BioTecNika"] = lambda: from_biotecnika(place)
    collected, used, skipped = [], set(), set()
    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = {pool.submit(fn): name for name, fn in tasks.items()}
        for future in as_completed(futures):
            name = futures[future]
            name = "Himalayas" if name.startswith("Himalayas") else name
            try:
                collected.extend(future.result())
                used.add(name)
            except Exception:
                skipped.add(name)

    matched = []
    for job in collected:
        level = location_level(job, place)
        if level:
            matched.append({**job, "location_level": level})
    # A city search should not keep other towns in the same state when the city itself has listings.
    if place.kind == "city" and any(job["location_level"] == 3 for job in matched):
        matched = [job for job in matched if job["location_level"] != 2]
    # The fullest copy of a listing wins, then the closest one.
    matched.sort(key=lambda job: (-job["location_level"], not job["description"], job["title"], job["company_name"]))
    matched = _dedupe(matched)
    report = {"sources_used": sorted(used - skipped), "sources_skipped": sorted(skipped)}
    if not skipped:
        if len(_cache) >= CACHE_LIMIT:
            _cache.pop(min(_cache, key=lambda k: _cache[k][0]))
        _cache[cache_key] = (time.time(), matched, report)
    return [dict(job) for job in matched], report
