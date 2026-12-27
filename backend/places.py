"""Work out which place a person typed, and whether a listing is in it.

City data comes from GeoNames (CC BY 4.0) through the geonamescache package.
data/admin1CodesASCII.txt is the GeoNames list of states and provinces.
Nothing here calls the network.
"""

import os
import re
import unicodedata
from dataclasses import dataclass, field
from functools import lru_cache

import geonamescache

REMOTE_WORDS = {"remote", "anywhere", "worldwide", "work from home", "wfh"}
COUNTRY_ALIASES = {
    "usa": "US", "us": "US", "u s": "US", "u s a": "US", "united states of america": "US", "america": "US",
    "uk": "GB", "u k": "GB", "great britain": "GB", "britain": "GB",
    "uae": "AE", "emirates": "AE", "korea": "KR", "south korea": "KR", "republic of korea": "KR",
    "czech republic": "CZ", "deutschland": "DE", "espana": "ES", "brasil": "BR", "holland": "NL",
    "the netherlands": "NL", "turkiye": "TR", "turkey": "TR", "vietnam": "VN", "viet nam": "VN", "ivory coast": "CI",
    "hong kong": "HK", "macau": "MO", "russia": "RU", "bharat": "IN",
}
# These are only read as a country when a listing writes them in capitals.
CAPITAL_ONLY = {"us", "u s"}
CONTINENTS = {
    "europe": "EU", "asia": "AS", "africa": "AF", "north america": "NA",
    "south america": "SA", "oceania": "OC",
}
CA_PROVINCES = {
    "AB": "01", "BC": "02", "MB": "03", "NB": "04", "NL": "05", "NS": "07", "ON": "08",
    "PE": "09", "QC": "10", "SK": "11", "YT": "12", "NT": "13", "NU": "14",
}
_REGION_WORDS = re.compile(r"^(?:state of|province of|emirate of)\s+|\s+(?:state|province|region|city|prefecture|emirate|governorate|county)$")


def fold(text) -> str:
    """Lower case, no accents, single spaces. Other scripts are kept."""
    text = unicodedata.normalize("NFKD", str(text or ""))
    text = "".join(ch for ch in text if not unicodedata.combining(ch)).lower()
    return re.sub(r"[\W_]+", " ", text).strip()


def _load():
    gc = geonamescache.GeonamesCache()
    countries, iso3, names3 = {}, {}, {}
    for code, row in gc.get_countries().items():
        countries[code] = row
        iso3[row["iso3"]] = code
        names3[fold(row["name"])] = code
    names3.update(COUNTRY_ALIASES)
    regions, region_names = {}, {}
    path = os.path.join(os.path.dirname(__file__), "data", "admin1CodesASCII.txt")
    with open(path, encoding="utf-8") as handle:
        for line in handle:
            key, name, ascii_name, _ = line.rstrip("\n").split("\t")
            code, admin = key.split(".", 1)
            regions[(code, admin)] = name
            for value in {fold(name), fold(ascii_name)}:
                for spelling in {value, _REGION_WORDS.sub("", value)}:
                    if len(spelling) > 2:
                        region_names.setdefault(spelling, set()).add((code, admin))
    cities, city_names = {}, {}
    for row in gc.get_cities().values():
        cid = row["geonameid"]
        cities[cid] = (row["name"], row["countrycode"], row["admin1code"], row["population"])
        spellings = {fold(row["name"])}
        for alt in row["alternatenames"]:
            value = fold(alt)
            # Three-letter names are mostly airport codes. Small towns' other
            # names collide with ordinary words, so only big cities keep them.
            if row["population"] >= 200000 and len(value) >= (4 if value.isascii() else 2):
                spellings.add(value)
        for value in spellings:
            city_names.setdefault(value, set()).add(cid)
    return countries, iso3, names3, regions, region_names, cities, city_names


COUNTRIES, ISO3, COUNTRY_NAMES, REGIONS, REGION_NAMES, CITIES, CITY_NAMES = _load()
US_STATES = {admin for code, admin in REGIONS if code == "US"}


@dataclass(frozen=True)
class Place:
    text: str
    kind: str                      # city, region, country, continent, remote, unknown
    name: str = ""
    country: str = ""
    region: str = ""
    city_id: int = 0
    remote: bool = False
    countries: frozenset = field(default_factory=frozenset)
    note: str = ""

    @property
    def key(self):
        return (self.kind, self.country, self.region, self.city_id, self.remote,
                fold(self.text) if self.kind in ("unknown", "continent") else "")

    @property
    def country_name(self):
        return COUNTRIES[self.country]["name"] if self.country else ""

    @property
    def full_name(self):
        if self.kind == "city" and fold(self.name) != fold(self.country_name):
            return f"{self.name}, {self.country_name}"
        return self.name or self.text

    def spellings(self):
        """Words to send to a source that filters location by substring."""
        if self.kind == "country":
            extra = {"US": ["United States", "USA"], "GB": ["United Kingdom", "GBR"], "AE": ["United Arab Emirates", "Dubai", "Abu Dhabi"]}
            largest = sorted((c for c in CITIES.values() if c[1] == self.country), key=lambda c: -c[3])[:3]
            return list(dict.fromkeys(extra.get(self.country, [self.name]) + [c[0] for c in largest]))[:5]
        plain = "".join(ch for ch in unicodedata.normalize("NFKD", self.name) if not unicodedata.combining(ch))
        typed = self.text.split(",")[0].strip()
        return list(dict.fromkeys(v for v in (self.name, plain, typed) if v))


def _region_matches(options, code, admin):
    return any(c == code and (not a or not admin or a == admin) for c, a in options)


def resolve_place(text: str) -> Place:
    text = re.sub(r"\s+", " ", str(text or "")).strip(" ,")
    key = fold(text)
    if key in REMOTE_WORDS:
        return Place(text, "remote", "Remote", remote=True)
    remote = re.match(r"^remote\s*(?:[,\-–(/]|in\b|from\b)?\s*(.+?)\)?$", text, re.I)
    if remote:
        inner = resolve_place(remote.group(1))
        if inner.country or inner.countries:
            return Place(text, inner.kind, inner.name, inner.country, inner.region, inner.city_id, True, inner.countries)
    if key in CONTINENTS:
        codes = frozenset(c for c, row in COUNTRIES.items() if row["continentcode"] == CONTINENTS[key])
        return Place(text, "continent", text.title(), countries=codes)
    parts = [part.strip() for part in re.split(r"[,/]", text) if part.strip()]
    head, rest = fold(parts[0]) if parts else "", parts[1:]
    wanted = []
    for part in rest:
        options, value = set(), fold(part)
        if value in COUNTRY_NAMES:
            options.add((COUNTRY_NAMES[value], ""))
        options |= REGION_NAMES.get(value, set())
        code = part.strip().upper()
        if code in US_STATES:
            options.add(("US", code))
        if code in CA_PROVINCES:
            options.add(("CA", CA_PROVINCES[code]))
        if code in COUNTRIES:
            options.add((code, ""))
        if options:
            wanted.append(options)

    def allowed(code, admin):
        return all(_region_matches(options, code, admin) for options in wanted)

    if not wanted and head in COUNTRY_NAMES:
        code = COUNTRY_NAMES[head]
        note = ""
        if any(c == "US" for c, _ in REGION_NAMES.get(head, ())):
            note = f"Read as the country {COUNTRIES[code]['name']}. For the US state, type “{parts[0]}, USA”."
        return Place(text, "country", COUNTRIES[code]["name"], code, note=note)
    state_named = head not in REGION_NAMES and _REGION_WORDS.sub("", head) in REGION_NAMES
    regions = [(c, a) for c, a in REGION_NAMES.get(_REGION_WORDS.sub("", head) if state_named else head, ()) if allowed(c, a)]
    towns = sorted((cid for cid in CITY_NAMES.get(head, ()) if allowed(CITIES[cid][1], CITIES[cid][2])),
                   key=lambda cid: (fold(CITIES[cid][0]) != head, -CITIES[cid][3]))
    town = towns[0] if towns else 0
    if regions:
        # A US state wins a shared name with a small town, such as California, Maryland.
        regions.sort(key=lambda item: (item[0] != "US", item))
        best = regions[0]
        same = town and (CITIES[town][1], CITIES[town][2]) in regions
        if not town or (not same and CITIES[town][3] < 300000) or (same and CITIES[town][3] < 300000 and best[0] in ("US", "CA")):
            return Place(text, "region", REGIONS[best], best[0], best[1])
    if town:
        name, code, admin, _ = CITIES[town]
        note = ""
        others = [CITIES[cid] for cid in towns[1:] if CITIES[cid][3] >= max(100000, CITIES[town][3] * 0.04) and fold(CITIES[cid][0]) == head]
        if others and not wanted:
            note = f"Read as {name}, {COUNTRIES[code]['name']}. For {others[0][0]} in {COUNTRIES[others[0][1]]['name']}, add the country."
        same_region = (code, admin) in regions
        return Place(text, "city", name, code, admin if same_region else "", town, note=note)
    return Place(text, "unknown", text)


_SPLIT = re.compile(r"\s*(?:;|\||·|\n|\bor\b|\band\b(?=\s+[A-Z][a-z]+,))\s*")


@lru_cache(maxsize=20000)
def listing_places(location: str, country_code: str = ""):
    """Every place a listing's location names, as (country, region, city id)."""
    found = set()
    location = re.split(r"\s+(?:Eligibility Criteria|Job Description)\b", location or "", maxsplit=1, flags=re.I)[0]
    # "Near Mumbai" means the job is outside that city.
    location = re.sub(r"\bnear\s+[A-Za-z][A-Za-z .'-]{1,40}", " ", location, flags=re.I)
    for segment in _SPLIT.split(location or ""):
        found |= _segment(segment, country_code)
    if not found and country_code:
        found.add((country_code, "", 0))
    return frozenset(found)


def _segment(segment, country_code):
    words = fold(segment).split()
    evidence, towns, index = [], [], 0
    raw_words = re.findall(r"\w+", segment)
    capitals = {w for w in raw_words if w.isupper()}
    while index < len(words):
        for size in range(min(5, len(words) - index), 0, -1):
            phrase = " ".join(words[index:index + size])
            if phrase in CAPITAL_ONLY and "US" not in capitals and "U" not in capitals:
                continue
            options = set(REGION_NAMES.get(phrase, ()))
            if phrase in COUNTRY_NAMES:
                options.add((COUNTRY_NAMES[phrase], ""))
            cities = CITY_NAMES.get(phrase, ())
            if options or cities:
                if options:
                    evidence.append(options)
                if cities:
                    towns.append((cities, options))
                index += size
                break
        else:
            index += 1
    for match in re.finditer(r"(?:^|[,\-–(\s])([A-Z]{2,3})(?=$|[,\-–)\s])", segment):
        code, options = match.group(1), set()
        alone = match.start(1) == 0 or segment[:match.start(1)].rstrip()[-1:] in ",-–(" or match.end(1) == len(segment.rstrip()) or segment[match.end(1):match.end(1) + 1] == ","
        if not alone:
            continue
        if len(code) == 3:
            if code in ISO3:
                options.add((ISO3[code], ""))
        else:
            if code in US_STATES:
                options.add(("US", code))
            if code in CA_PROVINCES:
                options.add(("CA", CA_PROVINCES[code]))
            if code in COUNTRIES:
                options.add((code, ""))
        if len(code) == 2 and match.end(1) != len(segment.rstrip(" )")):
            # In "Pune, MH, IN" only the last code can be the country.
            options = {o for o in options if o[1]} or (options if match.start(1) == 0 else set())
        if options:
            evidence.append(options)
    if country_code:
        evidence.append({(country_code, "")})
    result = set()
    for cities, own in towns:
        checks = [options for options in evidence if options is not own]
        fits = [cid for cid in cities if all(_region_matches(o, CITIES[cid][1], CITIES[cid][2]) for o in checks)]
        if not fits:
            fits = [cid for cid in cities if any(_region_matches(o, CITIES[cid][1], CITIES[cid][2]) for o in checks)] if len(towns) > 1 else []
        if not checks:
            fits = list(cities)
        if not checks and len(fits) > 1:
            # A shared name with no country to settle it is not proof of either place.
            sizes = sorted((CITIES[cid][3] for cid in fits), reverse=True)
            if sizes[0] < sizes[1] * 5:
                fits = []
        if fits:
            best = max(fits, key=lambda cid: CITIES[cid][3])
            result.add((CITIES[best][1], CITIES[best][2], best, bool(own)))
    # "Hauppauge, New York" is in the state, not in New York City.
    plain = {(c, a) for c, a, _, shared in result if not shared}
    result = {(c, a, cid) if not (shared and (c, a) in plain) else (c, a, 0) for c, a, cid, shared in result}
    if not result:
        for options in evidence:
            agreed = [o for o in options if all(_region_matches(e, *o) for e in evidence)]
            for option in (agreed or (list(options) if len(options) == 1 else [])):
                result.add((option[0], option[1], 0))
        # ", CA" with no known town is the US way to write California.
        if ("US", "CA", 0) in result:
            result.discard(("CA", "", 0))
    return result


def place_fit(place: Place, location: str, country_code: str = "", title: str = "") -> int:
    """3 in the place, 2 in the same named state, 0 not there."""
    spots = listing_places(location or "", country_code or "")
    if place.kind == "unknown":
        return 3 if re.search(r"(?<!\w)" + re.escape(fold(place.text)) + r"(?!\w)", fold(f"{location} {title}")) else 0
    best = 0
    title_spots = listing_places(title, "") if place.kind == "city" and title else ()
    for code, admin, cid in spots:
        if place.kind == "continent" and code in place.countries:
            best = 3
        elif place.kind == "country" and code == place.country:
            best = 3
        elif place.kind == "region" and (code, admin) == (place.country, place.region):
            best = 3
        elif place.kind == "city":
            if cid == place.city_id:
                best = 3
            elif place.region and (code, admin) == (place.country, place.region):
                best = max(best, 2)
            elif not cid and code == place.country and any(s[2] == place.city_id for s in title_spots):
                best = 3
    if not spots and any(s[2] == place.city_id for s in title_spots):
        best = 3
    return best
