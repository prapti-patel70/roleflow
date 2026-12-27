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
from job_sources import collect_jobs, add_parlel_details
from matching import JUNIOR, LEVEL, SENIOR, is_early_career, required_years, resume_field, role_fit
from places import place_fit, resolve_place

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


def ask_groq(prompt: str, max_tokens: int = 1500, valid=None):
    parsed, _provider = ask_free_model(prompt, max_tokens=max_tokens + 500, valid=valid)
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
    return parsed if isinstance(parsed, dict) and (valid is None or valid(parsed)) else None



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
        # The resume does not state a background, so do not add a lead-in sentence.
        # Keep the answer in the person's own words.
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



GROUNDING_STOPWORDS = set("""
a about above after again against all also am an and any are as at be because been before being below between both
but by can could did do does doing down during each few for from further had has have having he her here hers herself
him himself his how i if in into is it its itself just me more most my myself no nor not of off on once only or other
our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these
they this those through to too under until up very was we were what when where which while who whom why will with would
you your yours yourself yourselves add result results impact outcome example such like etc
""".split())


def _word_stem(word: str) -> str:
    word = word.lower()
    for suffix in ("ing", "ed", "es", "s"):
        if len(word) > len(suffix) + 2 and word.endswith(suffix):
            return word[: -len(suffix)]
    return word


def _content_stems(text: str) -> set:
    words = re.findall(r"[a-zA-Z][a-zA-Z+#]*", (text or "").lower().replace("’", "'"))
    return {_word_stem(w) for w in words if w not in GROUNDING_STOPWORDS and len(w) > 1}


def grounded_better_answer(better: str, answer: str, question: str, resume_text: str) -> str:
    """Keep a model rewrite only when it stays within what the candidate said.

    Models added actions the candidate never mentioned, such as checking server
    logs. If the rewrite brings in content words that are not in the answer, the
    question, or the resume, use the local rewrite, which only reuses their words.
    """
    better = (better or "").strip()
    if not better:
        return stronger_answer(answer, question, resume_text)
    allowed = _content_stems(answer) | _content_stems(question) | _content_stems(resume_text)
    allowed |= {_word_stem(w) for w in ("biotechnology", "student", "accounting", "computer", "science")}
    spoken = re.sub(r"\[[^\]]*\]", " ", better)
    extra = _content_stems(spoken) - allowed
    if extra:
        return stronger_answer(answer, question, resume_text)
    return better


NUMBER_CLAIM = re.compile(r"(?:\b\d+(?:\.\d+)?\s*%|\b\d+(?:\.\d+)?\s*(?:percent|x)\b|\b\d+\+)", re.I)


def _numbers_in(text: str) -> set:
    return set(re.findall(r"\d+(?:\.\d+)?", text or ""))


def drop_invented_numbers(value, known: set):
    """Remove example results with numbers that the resume and goal do not contain.

    A roadmap suggested writing "optimized PCR protocol reducing cycle time by 20%".
    A parenthetical example that holds such a number is dropped. Any other invented
    percentage is replaced by a placeholder the person fills with their own result.
    """
    if isinstance(value, dict):
        # current_fit is the model's own estimate, not a claim about past results.
        return {k: (v if k == "current_fit" else drop_invented_numbers(v, known)) for k, v in value.items()}
    if isinstance(value, list):
        return [drop_invented_numbers(v, known) for v in value]
    if not isinstance(value, str):
        return value

    def invented(fragment: str) -> bool:
        return any(n not in known for m in NUMBER_CLAIM.finditer(fragment) for n in re.findall(r"\d+(?:\.\d+)?", m.group(0)))

    def drop_paren(match):
        inner = match.group(0)
        return "" if invented(inner) else inner

    text = re.sub(r"\s*\((?:[^()]*)\)", drop_paren, value)

    def replace_claim(match):
        nums = re.findall(r"\d+(?:\.\d+)?", match.group(0))
        return match.group(0) if all(n in known for n in nums) else "[your actual result]"

    text = NUMBER_CLAIM.sub(replace_claim, text)
    return re.sub(r"\s{2,}", " ", text).replace(" .", ".").replace(" ,", ",").strip()


SKILL_LIST_VERBS = re.compile(r"\b(list|listing|include|including|add|adding|showcase|highlight|mention|incorporate|embed)\b", re.I)


def honest_fix_steps(steps, resume_text: str, job_desc: str):
    """Do not tell the candidate to list job skills the resume does not show as if they had them."""
    if not isinstance(steps, list):
        return steps
    resume_stems = _content_stems(resume_text)
    job_words = {w.lower() for w in re.findall(r"[a-zA-Z][a-zA-Z+#]*", job_desc or "")}
    out = []
    for step in steps:
        if not isinstance(step, str):
            out.append(step)
            continue
        if SKILL_LIST_VERBS.search(step) and not re.search(r"\bonly if\b|\bif you have\b|\bactually\b", step, re.I):
            named_missing = [
                w for w in {w.lower() for w in re.findall(r"[a-zA-Z][a-zA-Z+#]*", step)}
                if w in job_words and _word_stem(w) not in resume_stems and w not in GROUNDING_STOPWORDS and len(w) > 2
                and w not in ("skill", "skills", "keyword", "keywords", "technique", "techniques", "tool", "tools", "experience", "section", "resume")
            ]
            # The step can name the missing items without the word "skill", for example
            # "explicitly mention performing PCR, gel electrophoresis, cell culture, and ELISA assays".
            # Or it points back to them, for example "lists these specific laboratory techniques".
            refers_back = re.search(
                r"\b(?:these|those|the missing|the listed|the required)\b(?:\s+\w+){0,3}\s+"
                r"(?:skills?|keywords?|techniques?|tools?|requirements?|methods?)\b",
                step, re.I,
            )
            if named_missing or refers_back:
                step = step.rstrip(".") + ". Add a skill only if you have actually used it; otherwise name it as something you are learning."
        out.append(step)
    return out

def correct_zero_fit(current_fit, dream_job: str, resume_text: str):
    """A model rated a biotechnology resume 0% for "Bioinformatics scientist".

    0% is wrong when the dream job is in the same field as the resume, or when the
    resume already shows a skill the dream job names. In that case use the
    rule-based estimate. A 0% for a dream job in another field is left as it is.
    """
    if not isinstance(current_fit, str) or not re.match(r"\s*0\s*%", current_fit):
        return current_fit
    field = resume_field(resume_text)
    same_field = role_fit(field, {"title": dream_job}, set(tokens(resume_text)))[0] == "yes"
    shared_skill = bool(set(mentioned_skills(resume_text)) & set(mentioned_skills(dream_job)))
    if not (same_field or shared_skill):
        return current_fit
    local = local_roadmap(dream_job, resume_text)["current_fit"]
    percent = local.split("%", 1)[0]
    rest = re.sub(r"^\s*0\s*%\s*[-–—:]?\s*", "", current_fit)
    return f"{percent}% - {rest}".strip() if rest else local


def clean_company(company: str) -> str:
    company = re.sub(r"\s+", " ", company or "").strip()
    company = re.split(r",\s*(?:food regulatory consultancy|consultancy)\b", company, maxsplit=1, flags=re.I)[0]
    return company.strip(" .,")


def clean_title(title: str) -> str:
    title = title or ""
    title = re.sub(r"\s*\((?:m/f/d|m/w/d|m/f/x|f/m/d|w/m/d)\)", "", title, flags=re.I)
    title = re.sub(r"^(?:public:|job template:)\s*", "", title, flags=re.I)
    title = re.sub(r"\bAssitant\b", "Assistant", title)
    title = re.sub(r"\bspecialsit\b", "specialist", title, flags=re.I)
    return re.sub(r"\s{2,}", " ", title).strip()


def card_location(job: dict, place) -> str:
    """The location the source published, shortened. A remote role says so."""
    base = shorten_location(job.get("location"), place)
    if job.get("remote") and "remote" not in base.lower():
        return "Remote · " + base if base else "Remote"
    return base or "Location not stated by the source"


def shorten_location(location: str, place=None) -> str:
    location = (location or "").strip()
    location = re.sub(r"\(\s*do not use\s*\)\s*", "", location, flags=re.I).strip()
    workday = re.match(r"India\s*>\s*([^:>]+?)\s*:\s*(.+)$", location, re.I)
    if workday:
        location = workday.group(1).strip() + ", India · " + workday.group(2).strip()
    location = re.split(
        r"\s+(?:Contract Type|Time Type|Job Category|Position Type|Posted On|Job Req|Work Type|Working Hours|Category:|Traineeship|Country/Region|Eligibility Criteria|Job Description|Reports To)\b",
        location,
        maxsplit=1,
        flags=re.I,
    )[0].strip(" .,")
    if len(location) <= 80:
        return location
    parts = [part.strip() for part in location.split(",") if part.strip()]
    if len(parts) <= 4:
        return location[:77].rsplit(" ", 1)[0] + "..."
    if place is not None and place.kind == "city" and place_fit(place, location):
        return f"Open to {place.name}, and other locations"
    if place is not None and place.country_name and place.country_name.lower() in location.lower():
        return f"Open to {place.country_name}, and other locations"
    return "Open to many locations"


def requires_postgraduate(job: dict, resume_text: str) -> bool:
    """Drop a role that requires a master's or PhD when the resume is a bachelor's."""
    resume = resume_text or ""
    if re.search(r"\b(m\.?sc|master|ph\.?d|mba)\b", resume, re.I):
        return False
    blob = f"{job.get('title') or ''} {job.get('description') or ''}"
    degree = r"(?:m\.?\s?sc|m\.?\s?pharm|m\.?\s?tech|master[’']?s?(?: degree)?|ph\.?\s?d|post[- ]?graduat\w*)"
    asks = (r"(?:must|should|required|requires|qualification\w*|eligib\w*|hold|minimum)\b.{0,60}?\b" + degree + r"\b"
            r"|\b" + degree + r"\b.{0,40}?\brequired\b")
    for match in re.finditer(asks, blob, re.I):
        near = blob[max(0, match.start() - 60):match.end() + 80]
        # "B.Sc or M.Sc" and "Master's preferred" are still open to a bachelor's.
        if not re.search(r"\bb\.?\s?(?:sc|tech|pharm|e|s)\b|bachelor|\bgraduation\b|\bgraduates?\b|preferred|a plus|\bor equivalent", near, re.I):
            return True
    return False


def ai_review_listing(job: dict) -> bool:
    blob = f"{job.get('title') or ''} {job.get('description') or ''}".lower()
    return any(phrase in blob for phrase in (
        "ai-generated content",
        "ai generated content",
        "generate ai",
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


def shortlist(resume_text: str, jobs: list, field: str) -> tuple:
    """Listings the resume can be compared with, and how many were left out and why."""
    early = is_early_career(resume_text)
    words = set(tokens(resume_text))

    def level_ok(job):
        title = job.get("title") or ""
        if not early:
            return True
        if SENIOR.search(title) or (LEVEL.search(title) and not JUNIOR.search(title)):
            return False
        if re.search(r"\bph\.?d\b", title, re.I) and not re.search(r"\bph\.?d\b", resume_text, re.I):
            return False
        years = required_years(job.get("description"))
        title_years = required_years(title)
        if title_years is not None:
            years = title_years if years is None else max(years, title_years)
        return (years is None or years < 1) and not requires_postgraduate(job, resume_text)

    possible = [job for job in jobs if level_ok(job) and role_fit(field, job, words)[0] != "no"]
    # Titles that name the field go first, so the few detail reads are spent on them.
    possible.sort(key=lambda job: (role_fit(field, job, words)[0] != "yes", -job.get("location_level", 0)))
    add_parlel_details(possible)
    kept, unknown = [], 0
    for job in possible:
        verdict, reason = role_fit(field, job, words)
        if verdict == "unknown":
            unknown += 1
        elif verdict == "yes" and level_ok(job) and not (field == "life" and ai_review_listing(job)):
            kept.append({**job, "fit_reason": reason})
    return kept, {"field_unknown": unknown, "checked": len(jobs)}


def unknowns(job: dict) -> list:
    """What the listing does not say. The card repeats this instead of guessing."""
    missing = []
    if not (job.get("description") or "").strip():
        missing.append("duties, required degree and experience")
    elif required_years(job.get("description")) is None and not JUNIOR.search(job.get("title") or ""):
        missing.append("years of experience")
    if job.get("remote") and not job.get("country_code") and job.get("location", "").strip().lower() in ("", "remote", "any location / remote"):
        missing.append("which countries it accepts")
    return missing


def build_card(job: dict, resume_text: str, place) -> dict:
    title = str(job.get("title") or "")
    text = str(job.get("description") or "")
    resume_skills = mentioned_skills(resume_text)
    job_skills = mentioned_skills(title + " " + text)
    shared = [skill for skill in job_skills if skill in resume_skills]
    score = 5 + min(3, len(shared)) + (1 if JUNIOR.search(title) else 0)
    if text and required_years(text) in (0, 1):
        score += 1
    if not text.strip():
        # Nothing but a title was published, so a high score would be a guess.
        score = min(score, 5)
    if ai_review_listing(job):
        score = min(score, 6)
    why = job.get("fit_reason") or ""
    if shared and text.strip():
        why += " It also mentions " + ", ".join("PCR" if skill == "pcr" else skill for skill in shared[:4]) + " from your resume."
    missing = unknowns(job)
    if missing:
        why += " The source does not state " + " or ".join(missing) + ", so check that before you apply."
    description = role_excerpt(text, title) or "The source did not publish a description. Open the listing to read the duties and requirements."
    return {
        "title": clean_title(title),
        "company": clean_company(job.get("company_name")),
        "location": card_location(job, place),
        "score": max(1, min(10, score)),
        "description": label_ai_review(description, job),
        "why_good_fit": why.strip(),
        "missing_skills": [skill for skill in job_skills if skill not in resume_skills][:4],
        "url": job.get("url", ""),
        "source": job.get("source", ""),
        "not_stated": missing,
        "location_level": job.get("location_level", 0),
    }


def rank_cards(jobs: list, resume_text: str, place, limit: int = 25) -> list:
    pairs = [(build_card(job, resume_text, place), job) for job in jobs]
    pairs.sort(key=lambda pair: (-pair[0]["location_level"], -pair[0]["score"], not JUNIOR.search(pair[1]["title"]), pair[0]["title"]))
    return pairs[:limit]


def cards_from_model(result: dict, pairs: list) -> list:
    """Let the model reorder and explain. Facts always come from the listing."""
    matched, seen = [], set()
    for item in result.get("jobs") or []:
        try:
            index, score = int(item.get("index")), int(item.get("score"))
        except (TypeError, ValueError, AttributeError):
            continue
        if index in seen or not 0 <= index < len(pairs) or score < 5:
            continue
        seen.add(index)
        card = dict(pairs[index][0])
        if not card["not_stated"] or "duties" not in card["not_stated"][0]:
            card["score"] = min(10, score)
            card["why_good_fit"] = str(item.get("why_good_fit") or card["why_good_fit"])
            if isinstance(item.get("missing_skills"), list):
                card["missing_skills"] = [str(skill) for skill in item["missing_skills"]][:4]
        matched.append(card)
    matched.sort(key=lambda card: (-card["location_level"], -card["score"]))
    return matched[:6]



def model_answered_jobs(result, pairs) -> bool:
    """True when the model returned a usable job list, including an honest empty list."""
    if not isinstance(result, dict) or not isinstance(result.get("jobs"), list):
        return False
    if cards_from_model(result, pairs):
        return True
    jobs = result["jobs"]
    if not jobs:
        return True
    # Every pick was scored below 5, so the model judged none of them a close match.
    for item in jobs:
        if not isinstance(item, dict):
            return False
        try:
            index, score = int(item.get("index")), int(item.get("score"))
        except (TypeError, ValueError):
            return False
        if not 0 <= index < len(pairs) or score >= 5:
            return False
    return True

def result_note(place, cards: list, left_out: dict, report: dict, wider: str = "") -> str:
    """Plain facts about the search. Never says every site was searched."""
    name, parts = place.full_name, []
    if place.note:
        parts.append(place.note)
    if place.kind == "unknown":
        parts.append(f"“{place.text}” was not recognised as a city, region or country, so only listings with that exact text were kept. Check the spelling, or add the country.")
    if not cards:
        count = left_out["checked"]
        if count:
            parts.append(f"The sources returned {count} open {'listing' if count == 1 else 'listings'} for {name}, and none could be confirmed as a match for your resume.")
        else:
            parts.append(f"The sources that can be searched here returned no open listing for {name}.")
    elif cards and place.kind == "city" and all(card["location_level"] == 2 for card in cards):
        parts.append(f"None of these is in {name} itself. They are in the state or region of the same name.")
    elif cards and place.kind in ("country", "continent") and all(card["location_level"] == 1 for card in cards):
        parts.append(f"These are remote roles open to {name}. None is located there.")
    if left_out["field_unknown"]:
        n = left_out["field_unknown"]
        parts.append(f"{n} {'listing was' if n == 1 else 'listings were'} left out because the source does not say what field the job is in.")
    if wider:
        parts.append(wider)
    if report["sources_skipped"]:
        parts.append("Did not answer this time: " + ", ".join(report["sources_skipped"]) + ".")
    return " ".join(parts)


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

Say what the resume does not show. Do not say the candidate lacks a skill as a fact about them, and do not tell them to add a skill to the resume unless they have actually used it.

Job Description: {req.job_desc}
Resume: {req.resume_text}

Return ONLY a JSON object with no extra text:
{{
  "primary_reason": "one sentence explanation",
  "all_issues": ["issue 1", "issue 2", "issue 3"],
  "fix_plan_steps": ["step 1", "step 2", "step 3"]
}}"""
    result = ask_groq(prompt, valid=lambda r: bool(r.get("primary_reason")))
    if result and result.get("primary_reason"):
        result["fix_plan_steps"] = honest_fix_steps(result.get("fix_plan_steps"), req.resume_text, req.job_desc)
        return result
    return local_autopsy(req.job_desc, req.resume_text)


@app.post("/dream-job")
def dream_job(req: DreamJobRequest):
    if not req.dream_job.strip() or not req.resume_text.strip():
        raise HTTPException(status_code=400, detail="Add both the dream job and the resume.")
    prompt = f"""You are a career mentor. Build a 6-month roadmap for this person to reach their dream job.
Do not invent numbers, percentages, or results. Use a number only if it is in the resume. Do not suggest example resume lines with made-up results such as "reduced time by 20%".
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
    result = ask_groq(prompt, max_tokens=2000, valid=lambda r: bool(r.get("months")))
    if result and result.get("months"):
        known = _numbers_in(req.resume_text) | _numbers_in(req.dream_job)
        result = drop_invented_numbers(result, known)
        result["current_fit"] = correct_zero_fit(result.get("current_fit"), req.dream_job, req.resume_text)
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
    result = ask_groq(prompt, valid=lambda r: "score" in r)
    if result and "score" in result:
        result["better_answer"] = grounded_better_answer(result.get("better_answer"), req.answer, req.question, req.resume_text)
        return result
    return local_interview(req.question, req.answer, req.resume_text)


@app.post("/match-jobs")
def match_jobs(req: JobMatchRequest):
    if not req.resume_text.strip():
        raise HTTPException(status_code=400, detail="Upload a resume first.")
    preferred = (req.preferred_location or "").strip()
    if not preferred:
        raise HTTPException(status_code=400, detail="Add the job location you want: a city, region, country, or Remote.")
    place = resolve_place(preferred)
    field = resume_field(req.resume_text)
    found, report = collect_jobs(place, req.resume_text)
    jobs, left_out = shortlist(req.resume_text, found, field)
    pairs = rank_cards(jobs, req.resume_text, place)
    base = {"preferred_location": preferred, "understood_location": place.full_name, **report}

    if not pairs:
        wider = ""
        if place.kind in ("city", "region") and place.country_name != place.name:
            country = resolve_place(place.country_name)
            near, _ = shortlist(req.resume_text, collect_jobs(country, req.resume_text)[0], field)
            if near:
                wider = (f"{country.name} has {len(near)} {'match' if len(near) == 1 else 'matches'} elsewhere in the country or remote. "
                         f"Search “{country.name}” to see them.")
        return {"jobs": [], "source": "none", "location_note": result_note(place, [], left_out, report, wider), **base}

    listing = "\n".join(
        f"{i}. {job['title']} at {job['company_name']} ({card['location']}) | "
        # Remote OK does not grant AI use of its text, so only the title is sent.
        + ("description not published" if not job["description"] or job["source"] == "Remote OK" else role_excerpt(job["description"], job["title"]))
        for i, (card, job) in enumerate(pairs)
    )
    prompt = f"""You are a career advisor. Compare this resume with this numbered list of real job openings. Pick up to 6 and score each from 1 to 10.

Use only facts in the resume and the list. If a listing says "description not published", do not guess its duties or level.
Do not include weak matches to reach 6. The list is numbered from 0.

Resume: {req.resume_text}

Openings:
{listing}

Return ONLY a JSON object with no extra text:
{{
  "jobs": [
    {{"index": 0, "score": 8, "why_good_fit": "1 sentence using the resume", "missing_skills": ["skill the listing asks for"]}}
  ]
}}"""
    result = ask_groq(prompt, max_tokens=1500, valid=lambda r: model_answered_jobs(r, pairs))
    if result and model_answered_jobs(result, pairs):
        # An empty list is the model's answer: it kept none of the shortlist as a close match.
        # The same-field listings the rules kept are still shown below, with rule-based scores.
        cards = cards_from_model(result, pairs)
        source = "model"
        kept_by_rules = False
        if not cards:
            # The shortlist only holds listings the field rules judged to be the same
            # field as the resume. An empty AI answer must not hide those listings,
            # many of which publish only a title. Show them with the rule-based score.
            words = set(tokens(req.resume_text))
            cards = [card for card, job in pairs if role_fit(field, job, words)[0] == "yes"][:6]
            kept_by_rules = bool(cards)
        if kept_by_rules:
            source = "local"
            note = result_note(place, cards, left_out, report)
            extra = (f"The AI review kept none of the {len(pairs)} shortlisted listings as a close match, "
                     "so these are the listings the field rules judged to be the same field as your resume.")
            note = (note + " " + extra).strip()
        elif not cards:
            parts = [place.note] if place.note else []
            parts.append(f"The sources returned {left_out['checked']} open listings for {place.full_name}, and {len(pairs)} passed the resume and location checks.")
            parts.append(f"The AI review kept none of those {len(pairs)} as a close match.")
            note = " ".join(parts)
        else:
            note = result_note(place, cards, left_out, report)
        return {"jobs": cards, "source": source, "location_note": note, **base}
    cards = [card for card, _ in pairs[:6]]
    return {"jobs": cards, "source": "local", "location_note": result_note(place, cards, left_out, report), **base}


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
