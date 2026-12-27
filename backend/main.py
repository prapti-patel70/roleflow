from fastapi import FastAPI, UploadFile, File, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import pdfplumber
import json
import os
import io
import re
import requests
from dotenv import load_dotenv
from greeting import resolve_greeting
from model_router import ask_free_model, router_status, start_background_refresh
from job_sources import collect_jobs

load_dotenv()

app = FastAPI(title="Roleflow API")

# Local Vite origins are always allowed. Production origins can be added with
# ALLOWED_ORIGINS (comma-separated). The deployed Vercel site is included so a
# later deploy of this code does not block the browser.
DEFAULT_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "https://roleflow-kappa.vercel.app",
]
_origins_env = os.getenv("ALLOWED_ORIGINS", "")
_extra = [o.strip().rstrip("/") for o in _origins_env.split(",") if o.strip()]
allowed_origins = list(dict.fromkeys(DEFAULT_ORIGINS + _extra))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
client = None
if GROQ_API_KEY:
    from groq import Groq
    client = Groq(api_key=GROQ_API_KEY)

STORE_PATH = os.path.join(os.path.dirname(__file__), "local_store.json")

_firebase_creds_env = os.getenv("FIREBASE_CREDENTIALS", "").strip()
firebase_creds = None
firestore_credentials = None
if _firebase_creds_env:
    firebase_creds = json.loads(_firebase_creds_env)
elif os.path.exists(os.path.join(os.path.dirname(__file__), "firebase-key.json")):
    with open(os.path.join(os.path.dirname(__file__), "firebase-key.json")) as f:
        firebase_creds = json.load(f)

if firebase_creds:
    from google.oauth2 import service_account
    import google.auth.transport.requests
    FIRESTORE_PROJECT_ID = firebase_creds["project_id"]
    firestore_credentials = service_account.Credentials.from_service_account_info(
        firebase_creds,
        scopes=["https://www.googleapis.com/auth/datastore"],
    )
else:
    FIRESTORE_PROJECT_ID = None


def _load_local():
    if not os.path.exists(STORE_PATH):
        return {}
    try:
        with open(STORE_PATH) as f:
            return json.load(f)
    except (json.JSONDecodeError, OSError):
        return {}


def _save_local(data):
    tmp = STORE_PATH + ".tmp"
    with open(tmp, "w") as f:
        json.dump(data, f)
    os.replace(tmp, STORE_PATH)


def get_firestore_token():
    import google.auth.transport.requests
    auth_req = google.auth.transport.requests.Request()
    firestore_credentials.refresh(auth_req)
    return firestore_credentials.token


def firestore_url(collection: str, doc_id: str):
    return (
        f"https://firestore.googleapis.com/v1/projects/{FIRESTORE_PROJECT_ID}"
        f"/databases/(default)/documents/{collection}/{doc_id}"
    )


def firestore_save(collection: str, doc_id: str, data: dict):
    if firestore_credentials is None:
        store = _load_local()
        store.setdefault(collection, {})[doc_id] = data
        _save_local(store)
        return {"local": True}
    token = get_firestore_token()
    fields = {}
    for key, value in data.items():
        if isinstance(value, str):
            fields[key] = {"stringValue": value}
        elif isinstance(value, int):
            fields[key] = {"integerValue": value}
        else:
            fields[key] = {"stringValue": str(value)}
    body = {"fields": fields}
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    response = requests.patch(firestore_url(collection, doc_id), json=body, headers=headers, timeout=20)
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail="Could not save the resume.")
    return response.json()


def firestore_get(collection: str, doc_id: str):
    if firestore_credentials is None:
        store = _load_local()
        return store.get(collection, {}).get(doc_id)
    token = get_firestore_token()
    headers = {"Authorization": f"Bearer {token}"}
    response = requests.get(firestore_url(collection, doc_id), headers=headers, timeout=20)
    if response.status_code != 200:
        return None
    data = response.json()
    fields = data.get("fields", {})
    result = {}
    for key, value in fields.items():
        result[key] = list(value.values())[0]
    return result


class AutopsyRequest(BaseModel):
    job_desc: str
    resume_text: str


class DreamJobRequest(BaseModel):
    dream_job: str
    resume_text: str


class InterviewRequest(BaseModel):
    question: str
    answer: str
    resume_text: str = ""


class JobMatchRequest(BaseModel):
    resume_text: str
    preferred_location: str = ""


class SaveResumeRequest(BaseModel):
    user_id: str
    resume_text: str


class GetHistoryRequest(BaseModel):
    user_id: str


STOP = {
    "the", "and", "for", "with", "that", "this", "from", "your", "you", "are", "was",
    "have", "has", "had", "not", "but", "all", "can", "will", "our", "their", "they",
    "job", "role", "work", "working", "using", "use", "used", "into", "about", "who",
    "a", "an", "of", "to", "in", "on", "at", "by", "or", "as", "is", "be", "it",
    "looking", "seeking", "required", "requirements", "experience", "candidate",
    "candidates", "responsibilities", "including", "ability", "strong", "good",
    "plus", "years", "year", "team", "teams", "must", "should", "will", "need",
    "needs", "preferred", "knowledge", "skills", "skill", "developer", "engineer",
}


def tokens(text: str):
    words = re.findall(r"[a-zA-Z][a-zA-Z+#.]{1,}", (text or "").lower())
    return [w.strip(".") for w in words if w.strip(".") not in STOP and len(w.strip(".")) > 2]


def unique(seq):
    seen = set()
    out = []
    for item in seq:
        if item not in seen:
            seen.add(item)
            out.append(item)
    return out


def ask_groq(prompt: str, max_tokens: int = 1500):
    parsed, _provider = ask_free_model(prompt, max_tokens=max_tokens + 500)
    if parsed:
        return parsed
    if client is None:
        return None
    kwargs = dict(
        model=MODEL,
        max_tokens=max_tokens + 2000,
        messages=[{"role": "user", "content": prompt}],
    )
    try:
        try:
            response = client.chat.completions.create(reasoning_effort="low", **kwargs)
        except TypeError:
            response = client.chat.completions.create(**kwargs)
    except Exception:
        return None

    text = response.choices[0].message.content or ""
    clean = text.replace("```json", "").replace("```", "").strip()
    start, end = clean.find("{"), clean.rfind("}")
    if start != -1 and end > start:
        clean = clean[start:end + 1]
    try:
        parsed = json.loads(clean)
    except json.JSONDecodeError:
        return None
    return parsed if isinstance(parsed, dict) else None



def resume_intro(resume_text: str) -> str:
    """Use a background the resume already states. Do not invent one."""
    text = resume_text or ""
    student = bool(re.search(r"\b(student|bsc|b\.sc|bachelor|undergraduate)\b", text, re.I))
    if re.search(r"biotech", text, re.I) and student:
        return "I am a biotechnology student."
    if re.search(r"\b(accounting|commerce)\b", text, re.I) and student:
        return "I am an accounting student."
    if re.search(r"computer science|software", text, re.I) and student:
        return "I am a computer science student."
    return ""


def stronger_answer(answer: str, question: str = "", resume_text: str = "") -> str:
    """Rewrite the answer in the person's own words. Do not invent a result."""
    text = re.sub(r"\s+", " ", (answer or "").strip())
    if not text:
        return "Start with who you are, give one example of what you did, and finish with the result."
    # Turn a flat sentence into a spoken answer, using only words already said.
    rewritten = text
    match = re.match(
        r"^(I worked on .+?) where (I .+)$",
        rewritten,
        flags=re.I,
    )
    if match:
        first = match.group(1).rstrip(".")
        second = match.group(2).strip()
        if second[-1] not in ".!?":
            second += "."
        rewritten = f"{first}. {second[0].upper() + second[1:]}"
    q = (question or "").lower()
    if "yourself" in q and not re.match(r"^(i am|i'm|my name)\b", rewritten, flags=re.I):
        # The question asks who they are, but the answer only gives an example.
        # Use the background already on the resume. Do not invent one.
        intro = resume_intro(resume_text)
        if intro:
            rewritten = intro + " " + rewritten
        elif not rewritten.lower().startswith("about who i am"):
            rewritten = "About who I am and my background, here is one example from my work. " + rewritten
    if rewritten[-1] not in ".!?":
        rewritten += "."
    # The missing result stays in the improvements. Do not put that instruction inside the suggested answer.
    return rewritten


def local_interview(question: str, answer: str, resume_text: str = "") -> dict:
    words = tokens(answer)
    n = len(answer.split())
    q_words = set(tokens(question))
    overlap = len(q_words & set(words))
    score = 3
    if n >= 25:
        score += 2
    elif n >= 12:
        score += 1
    if n >= 60:
        score += 1
    if overlap:
        score += 1
    if re.search(r"\b(i|my|we)\b", answer.lower()):
        score += 1
    if re.search(r"\b(result|improved|built|led|reduced|increased|project)\b", answer.lower()):
        score += 1
    score = max(1, min(10, score))
    strengths = []
    improvements = []
    has_example = bool(re.search(
        r"\b(result|improved|built|led|reduced|increased|project|worked|lab|internship|repeated|checked|failed)\b|did not work",
        answer.lower(),
    ))
    if n >= 25:
        strengths.append("The answer is long enough to explain the point.")
    elif has_example:
        strengths.append("You included something you actually did.")
    else:
        improvements.append("Add a concrete example and say what you did, not only what you know.")
    if overlap or re.search(r"\b(i|i am|i'm|my|we)\b", answer.lower()):
        strengths.append("The answer is about you and stays close to the question.")
    else:
        improvements.append("Tie the answer back to the question in the first sentence.")
    if re.search(r"\b(result|improved|built|led|reduced|increased)\b", answer.lower()):
        strengths.append("You mention an action or a result.")
    else:
        improvements.append("End with a result or what you learned.")
    if not strengths:
        strengths.append("You gave an answer that can be built on.")
    if not improvements:
        improvements.append("Add one number or outcome so the example is easier to remember.")
    return {
        "score": score,
        "overall": "This score looks at how clearly you answered, whether you stayed on the question, and whether you gave an example.",
        "strengths": strengths[:3],
        "improvements": improvements[:3],
        "better_answer": stronger_answer(answer, question, resume_text),
        "source": "local",
    }



SKILL_HINTS = [
    "pcr", "data analysis", "python", "excel", "sql", "statistics", "microbiology",
    "cell culture", "chromatography", "spectroscopy", "quality control", "gmp",
    "clinical research", "documentation", "communication", "patient care",
    "pharmacology", "biotechnology", "lab techniques", "sample preparation",
    "machine learning", "java", "javascript", "react", "accounting", "finance",
    "marketing", "sales", "project management", "teaching", "research",
]


def mentioned_skills(text: str):
    lower = (text or "").lower()
    return [skill for skill in SKILL_HINTS if skill in lower]


def local_autopsy(job_desc: str, resume_text: str) -> dict:
    job_skills = mentioned_skills(job_desc)
    resume_skills = set(mentioned_skills(resume_text))
    missing = [skill for skill in job_skills if skill not in resume_skills][:6]
    shared = [skill for skill in job_skills if skill in resume_skills][:6]
    related_field = [skill for skill in resume_skills if skill in (
        "biotechnology", "pcr", "data analysis", "microbiology", "cell culture",
        "clinical research", "lab techniques",
    )]
    related_field = sorted(related_field, key=lambda skill: ["biotechnology", "pcr", "data analysis"].index(skill) if skill in ("biotechnology", "pcr", "data analysis") else 99)
    proof_gap = False
    # "Research" in a job title is often the role, not a skill the resume forgot to name.
    if "research" in missing and related_field:
        missing = [skill for skill in missing if skill != "research"]
        proof_gap = True
    if proof_gap and missing:
        primary = (
            "The resume already shows " + ", ".join(("PCR" if skill == "pcr" else skill) for skill in related_field[:3])
            + ". It does not yet show proof of research work, and it does not clearly show: "
            + ", ".join(missing[:4]) + "."
        )
    elif proof_gap:
        primary = (
            "The resume already shows " + ", ".join(("PCR" if skill == "pcr" else skill) for skill in related_field[:3])
            + ". It does not yet show proof of research work, such as a project, the method, and the result."
        )
    elif missing:
        primary = "The resume does not clearly show these skills from the job: " + ", ".join(missing[:4]) + "."
    elif shared:
        primary = "The resume already shows " + ", ".join(shared) + ". The rejection may be about how clearly that experience is described, or about fit, rather than a missing skill."
    else:
        primary = "The job description does not name a skill that can be checked directly against the resume, so the reason is hard to pin to one missing skill."
    issues = []
    if proof_gap:
        issues.append("Proof of research work is not shown yet. That is different from missing the field itself.")
    if missing:
        issues.append("Skills to show more clearly: " + ", ".join(missing) + ".")
    elif shared and not proof_gap:
        issues.append("Already present: " + ", ".join(shared) + ". Make the evidence for these easier to see.")
    if len(resume_text.split()) < 80:
        issues.append("The resume text is short, so skills and results may not be visible.")
    if not re.search(r"\d", resume_text):
        issues.append("There are no numbers or measurable results in the resume text.")
    if not issues:
        issues.append("Check that each required skill is backed by a project or result.")
    fixes = []
    if proof_gap:
        fixes.append("Add proof of research work you actually did, such as the project, the method, and the result.")
    if missing:
        fixes.append("Add these skills only where you have real experience: " + ", ".join(missing[:4]) + ".")
    fixes.append("Rewrite one bullet so it names the skill, the action and the result.")
    fixes.append("Mirror the job title or the closest role you have actually done.")
    return {
        "primary_reason": primary,
        "all_issues": issues,
        "fix_plan_steps": fixes,
        "source": "local",
    }


def local_roadmap(dream_job: str, resume_text: str) -> dict:
    resume_skills = mentioned_skills(resume_text)
    goal_skills = mentioned_skills(dream_job)
    shared = [skill for skill in goal_skills if skill in resume_skills]
    missing = [skill for skill in goal_skills if skill not in resume_skills][:5]
    if "biotech" in dream_job.lower() and "biotechnology" in resume_skills and "biotechnology" not in shared:
        shared.append("biotechnology")
    if goal_skills or shared:
        fit = int(round(100 * len(shared) / max(1, len(set(goal_skills) | set(shared)))))
        fit = max(20, min(90, fit if shared else 25))
    elif resume_skills:
        fit = 45
    else:
        fit = 25
    target = dream_job.strip() or "your dream job"
    related_field = [skill for skill in resume_skills if skill in (
        "biotechnology", "pcr", "data analysis", "microbiology", "cell culture",
        "clinical research", "lab techniques", "biology",
    )]
    # A dream title such as "research associate" uses "research" as the role name.
    # If the resume already shows a related field, that word is not a missing skill.
    proof_gap = False
    if "research" in missing and related_field:
        missing = [skill for skill in missing if skill != "research"]
        proof_gap = True
    preferred_order = ["biotechnology", "pcr", "data analysis", "python"]
    related_field = sorted(related_field, key=lambda skill: preferred_order.index(skill) if skill in preferred_order else 99)
    shown = ", ".join(("PCR" if skill == "pcr" else skill) for skill in (related_field[:3] or resume_skills[:3]))
    if proof_gap:
        gap = "proof of research work, such as a project you did, the method, and the result"
        foundation = (
            f"Your resume already shows {shown}. It does not yet show {gap}. "
            "Add that proof only from work you actually did."
        )
    elif missing:
        gap = ", ".join(missing)
        foundation = f"Close the clearest gaps for {target}: {gap}."
    else:
        gap = "clearer proof of " + (shown if shown else "the skills you already list")
        foundation = f"Make the evidence easier to see for {target}: {gap}."
    return {
        "current_fit": f"{fit}% based on the skills visible in the resume for “{target}”. This is an estimate, not a hiring decision.",
        "goal": (
            f"Be ready to apply for {target} by showing proof of research work you have actually done."
            if proof_gap
            else f"Be ready to apply for {target} with projects that show the missing pieces."
        ),
        "months": [
            {
                "period": "Month 1-2: Foundation",
                "focus": foundation,
                "actions": [
                    "List the skills named in the target role and mark which ones your resume already proves.",
                    f"Build evidence for {gap}, using work or study you can show.",
                    "Rewrite the resume summary so it names the target role.",
                ],
                "milestone": "A one-page gap list and an updated resume summary.",
            },
            {
                "period": "Month 3-4: Build",
                "focus": "Turn the gaps into one project a reviewer can open.",
                "actions": [
                    f"Build one small project aimed at {target}.",
                    "Write what you did, the tools, and the result.",
                    "Ask one person in that field to review the project.",
                ],
                "milestone": "One finished project with a short write-up.",
            },
            {
                "period": "Month 5-6: Polish",
                "focus": "Apply with evidence, and practise explaining it.",
                "actions": [
                    "Add the project to the resume with the result you actually got. Do not add a number you do not have.",
                    "Practise a two-minute answer about that project.",
                    "Apply to entry-level or internship roles that match the target.",
                ],
                "milestone": "Resume updated and at least five relevant applications sent.",
            },
        ],
        "source": "local",
    }


def fetch_jobs():
    real_jobs = []
    for page in (1, 2):
        try:
            r = requests.get(
                "https://www.arbeitnow.com/api/job-board-api",
                params={"page": page},
                timeout=10,
            )
            real_jobs += r.json().get("data", [])
        except Exception:
            break
    return real_jobs[:40]


def clean_title(title: str) -> str:
    title = title or ""
    title = re.sub(r"\s*\((?:m/f/d|m/w/d|m/f/x|f/m/d|w/m/d)\)", "", title, flags=re.I)
    title = re.sub(r"^(?:public:|job template:)\s*", "", title, flags=re.I)
    return re.sub(r"\s{2,}", " ", title).strip()


COUNTRY_PREFERENCES = {
    "india", "usa", "us", "united states", "germany", "uk", "united kingdom",
}


def job_names_preferred_place(job: dict, preferred: str) -> bool:
    """A city or state search keeps a listing only when that place is named."""
    preferred = (preferred or "").strip()
    key = preferred.lower()
    if not preferred or key in ("remote", "anywhere", "worldwide") or key in COUNTRY_PREFERENCES:
        return True
    blob = f"{job.get('title') or ''} {job.get('location') or ''}"
    if re.search(r"\b" + re.escape(preferred) + r"\b", blob, re.I):
        return True
    if key == "california" and re.search(r",\s*ca\b", blob, re.I):
        return True
    return False


def names_preferred_place(job: dict, preferred: str) -> bool:
    preferred = (preferred or "").strip()
    if not preferred or preferred.lower() in ("remote", "anywhere", "worldwide"):
        return False
    blob = f"{job.get('title') or ''} {job.get('location') or ''}"
    return bool(re.search(r"\b" + re.escape(preferred) + r"\b", blob, re.I))


def card_location(job: dict, preferred: str = "") -> str:
    """Show the preferred city when the title names it, and say Remote when the listing says so."""
    base = shorten_location(job.get("location"), preferred)
    preferred = (preferred or "").strip()
    desc = str(job.get("description") or "")
    remote = bool(re.search(r"location:\s*remote|\bfully remote\b|\b100% remote\b", desc, re.I))
    parts = []
    if names_preferred_place(job, preferred) and preferred.lower() not in base.lower():
        parts.append(preferred)
    if remote and "remote" not in base.lower() and "remote" not in " ".join(parts).lower():
        parts.append("Remote")
    if base and base not in parts:
        parts.append(base)
    return " · ".join(parts) if parts else base


def location_note(cards: list, preferred: str) -> str:
    preferred = (preferred or "").strip()
    if not cards or not preferred or preferred.lower() in ("remote", "anywhere", "worldwide"):
        return ""
    named = [
        card for card in cards
        if re.search(
            r"\b" + re.escape(preferred) + r"\b",
            f"{card.get('title') or ''} {card.get('location') or ''}",
            re.I,
        )
    ]
    if named:
        return ""
    return (
        f"None of these close matches name {preferred}. "
        f"They are roles the allowed job sources list as open to people in that wider area, "
        f"and a listing marked Remote can be done from {preferred}. "
        f"They are not listings located in {preferred} itself."
    )


def shorten_location(location: str, preferred: str = "") -> str:
    location = (location or "").strip()
    if len(location) <= 80:
        return location
    parts = [part.strip() for part in location.split(",") if part.strip()]
    if len(parts) <= 4:
        return location[:77].rsplit(" ", 1)[0] + "..."
    preferred = (preferred or "").strip()
    names = {part.lower() for part in parts}
    if preferred and preferred.lower() in names:
        return f"Open to {preferred}, and other locations"
    try:
        from job_sources import location_terms
        hints = [term for term in location_terms(preferred) if term.lower() in names]
    except Exception:
        hints = []
    if hints:
        label = max(hints, key=len)
        return f"Open to {label.title() if label.islower() else label}, and other locations"
    return "Open to many locations"



LIFE_TITLE = re.compile(
    r"\b(biotech|biotechnology|biology|biological|biologist|biochemist|biochemistry|"
    r"genomics|genome|bioprocess|microbiology|laboratory|life sciences?|"
    r"pharmaceutical|pharmacology)\b",
    re.I,
)
SALES_TITLE = re.compile(
    r"\b(sales|commercial|account executive|account manager|business development)\b",
    re.I,
)
SOFTWARE_TITLE = re.compile(
    r"\b(software|developer|frontend|backend|full[- ]stack|programmer|devops|react(?:\.js)?|javascript)\b",
    re.I,
)
FINANCE_TITLE = re.compile(r"\b(finance|accountant|accountants|accounting|accounts|banking|cfo)\b", re.I)
SENIOR_TITLE = re.compile(
    r"\b(senior|sr\.?|lead|leader|principal|head|manager|director|staff|vice president|vp)\b",
    re.I,
)


def resume_field(resume_text: str) -> str:
    lower = (resume_text or "").lower()
    if re.search(r"biotech|biology|microbiology|life science|biochem", lower):
        return "life"
    if re.search(r"\b(sales|marketing)\b", lower):
        return "sales"
    if re.search(r"software|developer|javascript|react|computer science", lower):
        return "software"
    if re.search(r"\bpython\b", lower):
        return "software"
    if re.search(r"finance|accounting|banking", lower):
        return "finance"
    return ""


def resume_is_student(resume_text: str) -> bool:
    return bool(re.search(r"\b(student|intern|bsc|b\.sc|bachelor|undergraduate)\b", resume_text or "", re.I))


def field_fits(resume_text: str, job: dict) -> bool:
    """Field fit is judged from the job title, not from company marketing."""
    title = str(job.get("title") or "")
    field = resume_field(resume_text)
    if resume_is_student(resume_text) and SENIOR_TITLE.search(title):
        return False
    if re.search(r"\bph\.?d\b", title, re.I) and not re.search(r"\bph\.?d\b", resume_text or "", re.I):
        return False
    if field == "life":
        if SALES_TITLE.search(title):
            return False
        return bool(LIFE_TITLE.search(title))
    if field == "sales":
        return bool(SALES_TITLE.search(title))
    if field == "software":
        return bool(SOFTWARE_TITLE.search(title))
    if field == "finance":
        return bool(FINANCE_TITLE.search(title))
    return True


def ai_review_listing(job: dict) -> bool:
    blob = f"{job.get('title') or ''} {job.get('description') or ''}".lower()
    return any(phrase in blob for phrase in (
        "ai-generated",
        "ai generated",
        "model grading",
        "training data quality",
        "review ai",
        "evaluate ai",
    ))


def label_ai_review(description: str, job: dict) -> str:
    if not ai_review_listing(job):
        return description
    note = "This listing is contract work reviewing or writing AI training content. It is not a lab job. "
    if description.startswith(note):
        return description
    return note + description


def role_excerpt(description: str, title: str = "") -> str:
    text = re.sub(r"\s+", " ", description or "").strip()
    if not text:
        return ""
    start = None
    title_core = re.sub(r"\s*\(.*?\)", "", title or "").strip()
    title_core = re.sub(r"\s+", " ", title_core)
    if len(title_core) >= 8:
        idx = text.lower().find(title_core.lower())
        if idx > 30:
            start = idx
    if start is None:
        for marker in (
            r"\bPosition:\s*",
            r"\bJob Overview:\s*",
            r"\bJob Description:\s*",
            r"\bAbout the role\b",
            r"\bRole Responsibilities\b",
            r"\bWhat you will do\b",
            r"\bThe role\b",
        ):
            match = re.search(marker, text, re.I)
            if match:
                start = match.start()
                break
    if start:
        text = text[start:]
    if len(text) > 420:
        text = text[:417].rsplit(" ", 1)[0] + "..."
    return text


def local_match(resume_text: str, real_jobs: list, preferred: str = "") -> list:
    resume = set(tokens(resume_text))
    senior = re.compile(r"\b(senior|sr\.?|lead|principal|head|manager|director|staff|vice president|vp)\b", re.I)
    junior = re.compile(r"\b(junior|intern|internship|trainee|graduate|working student|entry)\b", re.I)
    scored = []
    field_known = bool(resume_field(resume_text))
    for job in real_jobs:
        if field_known and not field_fits(resume_text, job):
            continue
        blob = " ".join([
            str(job.get("title") or ""),
            str(job.get("company_name") or ""),
            " ".join(job.get("tags") or []),
            str(job.get("description") or "")[:1500],
        ])
        job_tokens = set(tokens(blob))
        overlap = sorted(resume & job_tokens)
        score = 3 + min(5, len(overlap))
        title = str(job.get("title") or "")
        resume_skill_set = set(mentioned_skills(resume_text))
        job_skill_set = set(mentioned_skills(blob + " " + title))
        score += 2 * len(resume_skill_set & job_skill_set)
        if resume_skill_set and not (resume_skill_set & job_skill_set) and not (resume & job_tokens):
            score -= 2
        if junior.search(title):
            score += 1
        if senior.search(title):
            score -= 2
        score = max(1, min(10, score))
        # A listing that reviews AI training content can share subject words with a lab resume.
        # Do not show that overlap as a perfect match for the lab role the title suggests.
        if ai_review_listing(job):
            score = min(score, 6)
        resume_skills = mentioned_skills(resume_text)
        job_skills = mentioned_skills(blob)
        missing = [skill for skill in job_skills if skill not in resume_skills][:4]
        shared_skills = [skill for skill in job_skills if skill in resume_skills][:4]
        if shared_skills:
            why = "Your resume shows " + ", ".join(shared_skills) + ", which this role asks for or relates to."
        elif resume_skills:
            why = "This listing does not mention the skills on your resume (" + ", ".join(resume_skills[:4]) + "), so it is a weaker fit."
        else:
            why = "The resume does not name a clear skill for this role yet, so treat it as a stretch."
        description = role_excerpt(job.get("description") or "", job.get("title") or "")
        if not description:
            description = (job.get("title") or "Role") + " at " + (job.get("company_name") or "the company") + "."
        description = label_ai_review(description, job)
        scored.append((score, len(overlap), {
            "title": clean_title(job.get("title")),
            "company": job.get("company_name"),
            "location": card_location(job, preferred),
            "score": score,
            "description": description,
            "why_good_fit": why,
            "missing_skills": missing,
            "url": job.get("url", ""),
            "source": job.get("source", ""),
        }, 1 if names_preferred_place(job, preferred) else 0))
    scored.sort(key=lambda row: (row[3], row[0], row[1]), reverse=True)
    # Do not fill the list with weak matches just to show six cards.
    kept = [row for row in scored if row[0] >= 5]
    return [row[2] for row in kept[:6]]


def cards_from_model(result: dict, real_jobs: list, preferred: str = "") -> list:
    matched = []
    seen = set()
    for item in result.get("jobs", []):
        try:
            idx = int(item.get("index"))
        except (TypeError, ValueError):
            continue
        # Models sometimes number the list from 1. Accept that only when 0 is absent
        # and the index equals the list length.
        if idx == len(real_jobs) and 0 not in seen:
            idx = len(real_jobs) - 1
        if idx in seen or not (0 <= idx < len(real_jobs)):
            continue
        seen.add(idx)
        real = real_jobs[idx]
        try:
            score = max(0, min(10, int(item.get("score", 0))))
        except (TypeError, ValueError):
            score = 0
        matched.append({
            "title": clean_title(real.get("title")),
            "company": real.get("company_name"),
            "location": card_location(real, preferred),
            "score": score,
            "description": label_ai_review(role_excerpt(real.get("description") or item.get("description") or "", real.get("title") or ""), real),
            "why_good_fit": item.get("why_good_fit", ""),
            "missing_skills": item.get("missing_skills", []),
            "url": real.get("url", ""),
        })
    return matched




@app.get("/greeting")
def greeting(request: Request, timezone: str = ""):
    return resolve_greeting(request, timezone)


@app.get("/")
def home():
    return {
        "message": "Roleflow API is running!",
        "ai": "free-models" if router_status()["free_models_ready"] else ("groq" if client is not None else "local"),
        "models": router_status(),
        "storage": "firestore" if firestore_credentials is not None else "local",
    }


@app.post("/upload-resume")
async def upload_resume(file: UploadFile = File(...)):
    filename = (file.filename or "").lower()
    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if not (filename.endswith(".pdf") or contents.startswith(b"%PDF")):
        raise HTTPException(status_code=400, detail="Upload a PDF resume.")
    try:
        text = ""
        with pdfplumber.open(io.BytesIO(contents)) as pdf:
            for page in pdf.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + "\n"
    except Exception:
        raise HTTPException(status_code=400, detail="This file could not be read as a PDF.")
    if not text.strip():
        raise HTTPException(status_code=422, detail="Could not extract text from PDF.")
    return {
        "message": "Resume uploaded successfully!",
        "resume_text": text,
        "characters": len(text),
    }


@app.post("/rejection-autopsy")
def rejection_autopsy(req: AutopsyRequest):
    if not req.job_desc.strip() or not req.resume_text.strip():
        raise HTTPException(status_code=400, detail="Add both the job description and the resume.")
    prompt = f"""You are a senior recruiter. A candidate was rejected.
Forensically analyze why, checking these failure points:
1. ATS keyword misses
2. Skills gap
3. Seniority mismatch
4. Tone mismatch
5. Formatting issues

Job Description: {req.job_desc}
Resume: {req.resume_text}

Return ONLY a JSON object with no extra text:
{{
  "primary_reason": "one sentence explanation",
  "all_issues": ["issue 1", "issue 2", "issue 3"],
  "fix_plan_steps": ["step 1", "step 2", "step 3"]
}}"""
    result = ask_groq(prompt)
    if result and result.get("primary_reason"):
        return result
    return local_autopsy(req.job_desc, req.resume_text)


@app.post("/dream-job")
def dream_job(req: DreamJobRequest):
    if not req.dream_job.strip() or not req.resume_text.strip():
        raise HTTPException(status_code=400, detail="Add both the dream job and the resume.")
    prompt = f"""You are a career mentor. Build a 6-month roadmap for this person to reach their dream job.
Do not treat a missing word in the resume as a missing skill. If the resume already shows a related field, say what is already there, and ask for proof of the work rather than telling them to learn that field from scratch.

Dream Job: {req.dream_job}
Current Resume: {req.resume_text}

Return ONLY a JSON object with no extra text:
{{
  "current_fit": "percentage and one sentence about current fit",
  "goal": "one sentence about the end goal",
  "months": [
    {{
      "period": "Month 1-2: Foundation",
      "focus": "what to focus on and why",
      "actions": ["specific action 1", "specific action 2", "specific action 3"],
      "milestone": "measurable goal to hit by end of this period"
    }},
    {{
      "period": "Month 3-4: Build",
      "focus": "what to focus on and why",
      "actions": ["specific action 1", "specific action 2", "specific action 3"],
      "milestone": "measurable goal to hit by end of this period"
    }},
    {{
      "period": "Month 5-6: Polish",
      "focus": "what to focus on and why",
      "actions": ["specific action 1", "specific action 2", "specific action 3"],
      "milestone": "measurable goal to hit by end of this period"
    }}
  ]
}}"""
    result = ask_groq(prompt, max_tokens=2000)
    if result and result.get("months"):
        return result
    return local_roadmap(req.dream_job, req.resume_text)


@app.post("/interview-feedback")
def interview_feedback(req: InterviewRequest):
    if not req.question.strip() or not req.answer.strip():
        raise HTTPException(status_code=400, detail="Add both the question and the answer.")
    prompt = f"""You are an expert interview coach. Evaluate this interview answer.

Question: {req.question}
Candidate's Answer: {req.answer}

Return ONLY a JSON object with no extra text:
{{
  "score": 7,
  "overall": "one sentence overall assessment",
  "strengths": ["strength 1", "strength 2"],
  "improvements": ["improvement 1", "improvement 2"],
  "better_answer": "a stronger version of the candidate's own answer. Use only what they said. If the result is missing, leave a clear place for them to add it. Do not invent an outcome."
}}"""
    result = ask_groq(prompt)
    if result and "score" in result:
        return result
    return local_interview(req.question, req.answer, req.resume_text)


@app.post("/match-jobs")
def match_jobs(req: JobMatchRequest):
    if not req.resume_text.strip():
        raise HTTPException(status_code=400, detail="Upload a resume first.")
    preferred = (req.preferred_location or "").strip()
    if not preferred:
        raise HTTPException(status_code=400, detail="Add the job location you want, such as Mumbai or California.")
    real_jobs, source_report = collect_jobs(preferred, req.resume_text)
    real_jobs = real_jobs[:250]
    real_jobs = [job for job in real_jobs if job_names_preferred_place(job, preferred)]
    if resume_field(req.resume_text):
        real_jobs = [job for job in real_jobs if field_fits(req.resume_text, job)]
    preferred_key = preferred.lower()
    city_search = preferred_key not in ("remote", "anywhere", "worldwide") and preferred_key not in COUNTRY_PREFERENCES
    if resume_field(req.resume_text) == "life" and city_search:
        real_jobs = [job for job in real_jobs if not ai_review_listing(job)]
    if not real_jobs:
        return {"jobs": [], "source": "none", "preferred_location": preferred, "location_note": "", **source_report}

    jobs_summary = "\n".join(
        f"{i}. {j.get('title')} at {j.get('company_name')} ({j.get('location')})"
        f" | remote: {j.get('remote')} | tags: {j.get('tags', [])}"
        for i, j in enumerate(real_jobs)
    )
    prompt = f"""You are a career advisor AI. Based on this resume and this numbered list of REAL current job openings, pick the 6 best matching jobs and score each from 1 to 10.

The candidate may be a student or early-career. Prefer junior, entry-level, intern, trainee, graduate and working-student roles.
Senior, lead, principal, head-of or manager roles that need many years of experience should score 3 or lower, unless the resume clearly shows that level.
Judge field fit separately from location fit. A job in the preferred location is not a match if the title is a different kind of work, such as sales for a biotechnology student. Do not include weak matches just to return 6 jobs.
Only pick jobs from the list, and refer to each one by its number. The list is numbered from 0.

Resume: {req.resume_text}

Available Jobs:
{jobs_summary}

Return ONLY a JSON object with no extra text:
{{
  "jobs": [
    {{
      "index": 0,
      "score": 8,
      "description": "2 sentence description based on the tags/role",
      "why_good_fit": "1 sentence why this candidate fits",
      "missing_skills": ["skill1", "skill2"]
    }}
  ]
}}"""
    result = ask_groq(prompt, max_tokens=2000)
    if result:
        matched = cards_from_model(result, real_jobs, preferred)
        if matched:
            return {
                "jobs": matched,
                "source": "model",
                "preferred_location": preferred,
                "location_note": location_note(matched, preferred),
                **source_report,
            }
    matched = local_match(req.resume_text, real_jobs, preferred)
    return {
        "jobs": matched,
        "source": "local",
        "preferred_location": preferred,
        "location_note": location_note(matched, preferred),
        **source_report,
    }


@app.post("/save-resume")
def save_resume(req: SaveResumeRequest):
    if not req.user_id.strip() or not req.resume_text.strip():
        raise HTTPException(status_code=400, detail="A user id and resume text are required.")
    firestore_save("users", req.user_id.strip(), {"resume_text": req.resume_text})
    return {"message": "Resume saved successfully!"}


@app.post("/get-history")
def get_history(req: GetHistoryRequest):
    if not req.user_id.strip():
        raise HTTPException(status_code=400, detail="A user id is required.")
    result = firestore_get("users", req.user_id.strip())
    if result is None:
        return {"message": "No history found for this user."}
    return result


start_background_refresh()
