"""Offline checks for place reading and field matching. Run: python -m pytest backend/test_matching.py"""
import pytest

import job_sources
import main
from matching import is_early_career, required_years, resume_field, role_fit
from places import place_fit, resolve_place

JANE = "Jane Doe\nBiotechnology student\nSkills: Python, PCR, data analysis\nEducation: BSc Biotechnology, Ganpat University"


@pytest.mark.parametrize("wanted,location,ok", [
    ("Mumbai", "Mumbai, Maharashtra, India", True), ("Mumbai", "Navi Mumbai, India", False),
    ("Bombay", "Mumbai", True), ("California", "San Carlos, CA", True), ("California", "Santa Monica", True),
    ("California", "Toronto, CA", False), ("California", "Tijuana, Baja California", False),
    ("Toronto, Canada", "Toronto, ON", True), ("Toronto", "Toronto, Ohio", False),
    ("London", "London, Ontario, Canada", False), ("London, Ontario", "London, ON", True),
    ("London, Ontario", "London", False), ("Paris", "Paris, TX", False), ("Paris", "Paris, France", True),
    ("Manchester", "ADVENTHEALTH MANCHESTER", False), ("Manchester", "07932 - CVS Manchester NH, L.L.C", False),
    ("Manchester", "Manchester, United Kingdom", True), ("UAE", "DUBAI GENERAL OFFICE", True),
    ("São Paulo", "Sao Paulo, Brazil", True), ("Sao Paulo", "São Paulo", True), ("Bavaria", "München", True),
    ("Germany", "Munich", True), ("UK", "Milwaukee, WI", False), ("Georgia", "Atlanta, Georgia", False),
    ("Georgia, USA", "Atlanta, GA", True), ("New York", "Hauppauge, New York, United States", True),
    ("India", "Pune Biotech, MH, IN", True), ("Berlin", "Barcelona, Berlin or Madrid", True), ("Europe", "Lyon, France", True),
])
def test_place(wanted, location, ok):
    assert bool(place_fit(resolve_place(wanted), location)) is ok


@pytest.mark.parametrize("title,company,about,expected", [
    ("Lab Associate", "IQVIA", "", "yes"), ("Officer – Production Microbial", "Lupin", "", "yes"),
    ("Research Associate", "Abbott Laboratories", "", "yes"), ("Regulatory Affairs Intern", "Merck", "", "yes"),
    ("Technicien de laboratoire PCR", "", "", "yes"), ("Research Scientist", "Waabi", "", "unknown"),
    ("2027 Intern - Research Scientist", "Adobe", "Creative, document, and marketing software", "no"),
    ("Research Scientist - Generative Audio", "Spotify", "", "no"), ("Research Scientist, World Models", "Waabi", "", "no"),
    ("Research Scientist, Neural Reconstruction", "Waabi", "", "no"), ("Research Scientist, Tokens", "Anthropic", "", "no"),
    ("Research Associate, Semiconductors & Semiconductor Capital Equipment", "Deutsche Bank", "", "no"),
    ("BTIG: Research, Research Associate, Associate (Energy & Infrastructure)", "US Bancorp", "", "no"),
    ("Laboratory Equipment Product Support Specialist", "", "", "no"), ("Pharmaberater Immunologie", "IQVIA", "", "no"),
])
def test_life_titles(title, company, about, expected):
    assert role_fit("life", {"title": title, "company_name": company, "company_about": about})[0] == expected


def test_german_compliance_role_is_not_life_science():
    job = {"title": "Compliance & Regulatory Coordinator", "company_name": "capiton", "description": "Private Equity Fonds Meldewesen"}
    assert role_fit("life", job)[0] == "no"


@pytest.mark.parametrize("text,years", [
    ("0–6 years of work experience", 0), ("3+ years of experience", 3), ("For 50 years we have led", None),
    ("1-3 years", 2), ("Freshers can apply", 0), ("", None),
])
def test_years(text, years):
    assert required_years(text) == years


def test_resume_reading():
    assert resume_field(JANE) == "life"
    assert resume_field("Chef, kitchen, menu planning") == "hospitality"
    assert is_early_career(JANE)
    assert not is_early_career("BSc Biology. 8 years of experience")
    assert role_fit("", {"title": "Reliability Planning Analyst"}, {"planning"})[0] == "no"


def _search(monkeypatch, jobs, location="Nairobi", model=None):
    report = {"sources_used": ["Parlel"], "sources_skipped": []}
    monkeypatch.setattr(main, "collect_jobs", lambda place, text: ([dict(j) for j in jobs], report))
    monkeypatch.setattr(main, "add_parlel_details", lambda jobs: None)
    monkeypatch.setattr(main, "ask_groq", lambda *a, **k: model)
    return main.match_jobs(main.JobMatchRequest(resume_text=JANE, preferred_location=location))


def _job(title, description="", **extra):
    return {**job_sources._job(title, "Acme", "Nairobi, Kenya", description, "https://example.org", "Parlel"), "location_level": 3, **extra}


def test_empty_place_says_so_and_invents_nothing(monkeypatch):
    result = _search(monkeypatch, [_job("Account Manager")])
    assert result["jobs"] == [] and "1 open listing for Nairobi, Kenya" in result["location_note"]


def test_missing_description_stays_missing_even_with_a_model(monkeypatch):
    model = {"jobs": [{"index": 0, "score": 10, "description": "Run PCR daily", "why_good_fit": "Freshers welcome"}]}
    card = _search(monkeypatch, [_job("Laboratory Technician")], model=model)["jobs"][0]
    assert card["score"] == 5 and "did not publish a description" in card["description"]
    assert "PCR" not in card["description"] and "Freshers" not in card["why_good_fit"]


def test_unknown_field_is_counted_not_shown(monkeypatch):
    result = _search(monkeypatch, [_job("Research Scientist")])
    assert result["jobs"] == [] and "does not say what field" in result["location_note"]


def test_feed_is_read_once(monkeypatch):
    calls = []

    class Reply:
        def raise_for_status(self): pass
        def json(self): return {"jobs": []}
    monkeypatch.setattr(job_sources.requests, "get", lambda *a, **k: calls.append(1) or Reply())
    job_sources._feed_cache.clear()
    job_sources.from_remotive(); job_sources.from_remotive()
    assert len(calls) == 1


@pytest.mark.parametrize("text,blocked", [
    ("Candidates must hold an M.Sc Biotechnology or M.Pharm with 2 years", True),
    ("Qualification: B.Sc or M.Sc in Microbiology", False),
    ("requires a Post Graduation in Microbiology or Graduation in Biotechnology", False),
    ("Master's degree preferred", False), ("PhD required", True),
])
def test_postgraduate(text, blocked):
    assert main.requires_postgraduate({"title": "Officer", "description": text}, JANE) is blocked


def test_router_moves_on_when_a_model_fails_or_returns_the_wrong_shape(monkeypatch):
    import model_router
    models = [{"provider": "openrouter", "model": name, "key": "test"} for name in ("down", "wrong", "good")]
    replies = {"wrong": '{"other": 1}', "good": '{"score": 7}'}

    def call(item, prompt, max_tokens):
        if item["model"] == "down":
            raise RuntimeError("429")
        return replies[item["model"]]

    monkeypatch.setattr(model_router, "refresh_models", lambda force=False: models)
    monkeypatch.setattr(model_router, "_call", call)
    monkeypatch.setattr(model_router, "_unhealthy_until", {})
    assert model_router.ask_free_model("x", valid=lambda r: "score" in r)[0] == {"score": 7}
    assert len(model_router._unhealthy_until) == 2
