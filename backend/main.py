from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import pdfplumber
from groq import Groq
import json
import os
import io
import requests
import json as json_lib
from google.oauth2 import service_account
import google.auth.transport.requests
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="Roleflow API")

# Allowed origins come from the ALLOWED_ORIGINS env var (comma-separated) in
# production, falling back to the local Vite dev server for local development.
DEFAULT_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]
_origins_env = os.getenv("ALLOWED_ORIGINS", "")
allowed_origins = [o.strip() for o in _origins_env.split(",") if o.strip()] or DEFAULT_ORIGINS

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

client = Groq(api_key=os.getenv("GROQ_API_KEY"))
MODEL = "llama-3.3-70b-versatile"

# ── Firebase Firestore (REST API, no grpc) ──────────────────────────────────
# Credentials come from the FIREBASE_CREDENTIALS env var (the raw service-account
# JSON) in production, falling back to the gitignored firebase-key.json locally.
_firebase_creds_env = os.getenv("FIREBASE_CREDENTIALS", "").strip()

if _firebase_creds_env:
    firebase_creds = json_lib.loads(_firebase_creds_env)
elif os.path.exists("firebase-key.json"):
    with open("firebase-key.json") as f:
        firebase_creds = json_lib.load(f)
else:
    raise RuntimeError(
        "No Firebase credentials found. Set the FIREBASE_CREDENTIALS environment "
        "variable to the contents of the service-account JSON key, or place "
        "firebase-key.json in the backend directory for local development."
    )

FIRESTORE_PROJECT_ID = firebase_creds["project_id"]

firestore_credentials = service_account.Credentials.from_service_account_info(
    firebase_creds,
    scopes=["https://www.googleapis.com/auth/datastore"]
)

def get_firestore_token():
    auth_req = google.auth.transport.requests.Request()
    firestore_credentials.refresh(auth_req)
    return firestore_credentials.token

def firestore_url(collection: str, doc_id: str):
    return f"https://firestore.googleapis.com/v1/projects/{FIRESTORE_PROJECT_ID}/databases/(default)/documents/{collection}/{doc_id}"

def firestore_save(collection: str, doc_id: str, data: dict):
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
    response = requests.patch(firestore_url(collection, doc_id), json=body, headers=headers)
    return response.json()

def firestore_get(collection: str, doc_id: str):
    token = get_firestore_token()
    headers = {"Authorization": f"Bearer {token}"}
    response = requests.get(firestore_url(collection, doc_id), headers=headers)
    if response.status_code != 200:
        return None
    data = response.json()
    fields = data.get("fields", {})
    result = {}
    for key, value in fields.items():
        result[key] = list(value.values())[0]
    return result


# ── Request models ───────────────────────────────────────────────────────────
class AutopsyRequest(BaseModel):
    job_desc: str
    resume_text: str

class DreamJobRequest(BaseModel):
    dream_job: str
    resume_text: str

class InterviewRequest(BaseModel):
    question: str
    answer: str

class JobMatchRequest(BaseModel):
    resume_text: str

class SaveResumeRequest(BaseModel):
    user_id: str
    resume_text: str

class GetHistoryRequest(BaseModel):
    user_id: str


def ask_groq(prompt: str, max_tokens: int = 1500) -> dict:
    response = client.chat.completions.create(
        model=MODEL,
        max_tokens=max_tokens,
        messages=[{"role": "user", "content": prompt}],
    )
    text = response.choices[0].message.content
    clean = text.replace("```json", "").replace("```", "").strip()
    return json.loads(clean)


@app.get("/")
def home():
    return {"message": "Roleflow API is running!"}


@app.post("/upload-resume")
async def upload_resume(file: UploadFile = File(...)):
    contents = await file.read()
    text = ""
    with pdfplumber.open(io.BytesIO(contents)) as pdf:
        for page in pdf.pages:
            page_text = page.extract_text()
            if page_text:
                text += page_text + "\n"
    if not text.strip():
        return {"error": "Could not extract text from PDF."}
    return {
        "message": "Resume uploaded successfully!",
        "resume_text": text,
        "characters": len(text)
    }


@app.post("/rejection-autopsy")
def rejection_autopsy(req: AutopsyRequest):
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
    return ask_groq(prompt)


@app.post("/dream-job")
def dream_job(req: DreamJobRequest):
    prompt = f"""You are a career mentor. Build a 6-month roadmap for this person to reach their dream job.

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
    return ask_groq(prompt, max_tokens=2000)


@app.post("/interview-feedback")
def interview_feedback(req: InterviewRequest):
    prompt = f"""You are an expert interview coach. Evaluate this interview answer.

Question: {req.question}
Candidate's Answer: {req.answer}

Return ONLY a JSON object with no extra text:
{{
  "score": 7,
  "overall": "one sentence overall assessment",
  "strengths": ["strength 1", "strength 2"],
  "improvements": ["improvement 1", "improvement 2"],
  "better_answer": "a short example of a stronger answer in 2-3 sentences"
}}"""
    return ask_groq(prompt)


@app.post("/match-jobs")
def match_jobs(req: JobMatchRequest):
    try:
        jobs_response = requests.get("https://www.arbeitnow.com/api/job-board-api", timeout=10)
        real_jobs = jobs_response.json().get("data", [])[:15]
    except Exception:
        real_jobs = []

    jobs_summary = "\n".join([
        f"- {j.get('title')} at {j.get('company_name')} ({j.get('location')}): {j.get('tags', [])}"
        for j in real_jobs
    ])

    prompt = f"""You are a career advisor AI. Based on this resume and this list of REAL current job openings, pick the 5 best matching jobs and score them.

Resume: {req.resume_text}

Available Jobs:
{jobs_summary}

Return ONLY a JSON object with no extra text:
{{
  "jobs": [
    {{
      "title": "exact job title from the list",
      "company": "exact company name from the list",
      "location": "exact location from the list",
      "score": 8,
      "description": "2 sentence description based on the tags/role",
      "why_good_fit": "1 sentence why this candidate fits",
      "missing_skills": ["skill1", "skill2"],
      "url": ""
    }}
  ]
}}"""
    return ask_groq(prompt, max_tokens=2000)


@app.post("/save-resume")
def save_resume(req: SaveResumeRequest):
    firestore_save("users", req.user_id, {"resume_text": req.resume_text})
    return {"message": "Resume saved successfully!"}


@app.post("/get-history")
def get_history(req: GetHistoryRequest):
    result = firestore_get("users", req.user_id)
    if result is None:
        return {"message": "No history found for this user."}
    return result