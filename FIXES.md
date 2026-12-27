# Roleflow local fix log

Date: 27 December 2026 (IST)

Goal: make Roleflow work end to end on this computer, test each feature, and keep a record of the issues, blockages and fixes.

Nothing in this log was pushed. The working copy is `/workspace/roleflow` on `main` at `4eaee03`, with local uncommitted changes only.

## What was blocked

- The live site `https://roleflow-kappa.vercel.app` cannot call its API from the browser. The deployed backend `https://roleflow.onrender.com` rejects the Vercel origin and localhost with HTTP 400, `Disallowed CORS origin`. Upload and job matching then show “Couldn't reach the server”.
- Called directly, the live AI routes `/interview-feedback`, `/rejection-autopsy`, `/dream-job` and `/match-jobs` returned HTTP 500. PDF upload, save and history worked when called directly.
- This computer has no `GROQ_API_KEY` and no Firebase service account. The original backend refused to start without both, because it created the Groq client and loaded Firebase credentials at import.
- The live deployment was not changed. Fixing the hosted site needs a push and a redeploy, and that was not allowed without permission.
- Opus was requested earlier, but the connected GitHub account cannot access `prapti-patel70/roleflow`, so that cloud run could not start. The fixes were made directly in the local clone.
- A real signed-in account was not available, so a successful email login, Google login, and the signed-in profile page were not completed. A wrong password was tested.

## Issues found and what changed

### 1. Backend would not start locally

The API crashed on import when Groq or Firebase credentials were missing.

Fix: the backend now starts without those credentials. If `GROQ_API_KEY` is set, it still uses Groq. If the Groq call fails or returns unusable JSON, it uses a local review built from the resume, job text or answer. If Firebase credentials are missing, saved resumes go to `backend/local_store.json`. `GET /` reports which mode is active. Locally it reports `"ai": "local"` and `"storage": "local"`.

The local review is not the Groq model. It checks keyword overlap, answer length, and whether the answer mentions an action or result. It is enough for the features to return a usable result without a key.

### 2. Browser calls were blocked by CORS

The default allowed origins were only `localhost:5173` and `127.0.0.1:5173`.

Fix: local Vite dev and preview origins are allowed, and `https://roleflow-kappa.vercel.app` is included so a later deploy of this code would not block that site. Extra origins can still be added with `ALLOWED_ORIGINS`. A preflight from `http://127.0.0.1:5173` now returns 200 and `access-control-allow-origin: http://127.0.0.1:5173`.

### 3. Bad PDFs crashed or looked successful

A non-PDF upload returned HTTP 500. A PDF with no extractable text returned HTTP 200 with an `error` field. The upload page stored `resume_text` without checking the status, so a failed read could continue as if it had worked.

Fix: unreadable files return 400, and a PDF with no text returns 422, both with a clear `detail`. The upload page checks `res.ok` and `data.resume_text`, and shows the server message. A history-save failure no longer blocks the dashboard, because the resume is already in the browser.

### 4. AI features failed with 500

Interview feedback, rejection autopsy, dream-job roadmap and job matching failed on the live API, and could not run locally without Groq.

Fix: those routes validate empty input, try Groq when a key exists, and otherwise return the local result. Job matching still loads real Arbeitnow listings and returns the listing URL. If the model numbers jobs from 1, that index is accepted when it points at the last job.

### 5. Saved history was not tied to the signed-in user

History was keyed by a random browser id. Login said “pick up where you left off”, but signing in did not use the Firebase user id.

Fix: when someone is signed in, the app uses the Firebase uid. If the dashboard has no local resume, it checks that account’s history, then the earlier browser id, and copies a found resume onto the account id. This path was not exercised with a real login.

### 6. Interview practice required a microphone

There was no way to submit an answer without speech recognition.

Fix: the interview page has a typed-answer box. Feedback can be requested from typed text.

### 7. Feature errors hid the real reason

Job matches, interview feedback, rejection autopsy and the dream-job roadmap replaced any failed response with “Couldn't reach the server”.

Fix: if the server returns an error message, that message is shown.

### 8. Rejection autopsy ignored the uploaded resume

The resume box started empty, so the uploaded resume had to be pasted again.

Fix: the box is filled from the resume stored in the browser.

### 9. Small broken pieces

- The browser tab title was `frontend`. It is now `Roleflow`.
- Footer links About, Contact, Privacy and Terms pointed at `#`. They now open `/about`, `/contact`, `/privacy` and `/terms`.
- A wrong login showed `Error (auth/invalid-credential).` It now says `Email or password is incorrect.`

## Local test results

Servers used for the test:

- Backend: `http://127.0.0.1:8000`
- Frontend: `http://127.0.0.1:5173`

Checked in the browser, as a person using the pages:

| Feature | Result |
| --- | --- |
| Upload a text PDF | Reached the dashboard and showed the Jane Doe resume. |
| Upload a non-PDF | Stayed on upload and showed “This file could not be read as a PDF.” |
| Upload a PDF with no text | Stayed on upload and showed “Could not extract text from PDF.” |
| Dashboard history | After removing the browser copy of the resume, the dashboard loaded it again from backend history. |
| Job matches | Returned 6 real Arbeitnow roles, with an apply link to the listing. Saving a job wrote it to local storage. |
| Interview practice | A typed answer returned a score of 6/10, strengths, improvements and a suggested answer. |
| Rejection autopsy | The uploaded resume was prefilled. Analysis returned a primary reason, issues and a fix plan. |
| Dream job | “Frontend developer” returned a six-month roadmap with focus, actions and milestones. |
| Footer pages | About, Contact, Privacy and Terms opened their pages. |
| Login | A wrong password stayed on login and showed “Email or password is incorrect.” |
| Profile while logged out | Showed “Log in first”. |

Direct API checks also passed for upload, save, history, interview feedback, rejection autopsy, dream job and job matching.

## Still open

- The deployed Vercel site and Render API are unchanged, because nothing was pushed.
- Local AI results come from the keyword review unless `GROQ_API_KEY` is provided.
- Local saved history is a file on this computer unless Firebase credentials are provided.
- Successful login, Google sign-in, and the signed-in profile were not tested with a real account.
- Voice recording was not tested. The typed-answer path was tested.
- `npm run lint` still reports the earlier development warnings: fast-refresh exports in the auth and theme contexts, and a `setState` call in the dashboard count-up effect. The production build succeeds, and these do not stop the pages from working.

## How to run it locally

```bash
cd /workspace/roleflow/backend
/tmp/rfvenv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

```bash
cd /workspace/roleflow/frontend
npm run dev -- --host 127.0.0.1 --port 5173
```

Open `http://127.0.0.1:5173`.

## Review from a non-technical user

27 December 2026. A biotechnology student used the fixed local app at `http://127.0.0.1:5173`, starting with a cleared browser. The local fixes were left in place.

What worked for this person:

- The home page is clear about the problem: applications go out and nobody replies.
- Uploading a PDF resume worked and opened the dashboard, which showed the resume and the four next steps.
- Every main feature returned a result: job matches, interview feedback, rejection autopsy and the dream-job roadmap.
- Interview practice allowed a typed answer, which helped because speaking was not required.

What felt wrong or unhelpful:

- The dashboard says “Good morning there”, which feels like it does not know who is using it. The word and character counts do not say whether the resume is good.
- Job matches were mostly in Germany. One title was in German. Labels such as “(m/f/d)” were unclear. The job description on the card mostly repeated the job title.
- “Why this fits” said the shared words were “data” and “student”. “Skills to develop” listed “intern”, “machine”, “learning” and “months”, which do not read like skills.
- Interview feedback said “Local review of length, relevance and whether the answer includes an example.” That sounds like a note about the tool, not advice to the person. The suggested better answer repeated the question instead of writing a stronger answer.
- The rejection result said the resume was missing “hiring”, “know”, “lab” and “assistant”, even though the resume already mentioned PCR and data analysis, which the lab-assistant job asked for.
- The dream-job plan for “Research associate in a biotech company” said to study the basics of “research, associate, biotech, company”, and rated the fit at 10% keyword overlap. That did not feel like a plan written for a biotechnology student.

Overall reaction: the site is usable from start to finish, and it looks careful. The advice is the weak part. Several results sound like word matching, so this person would not fully trust them for a real application.

## Goal work log

27 December 2026. This section records the work toward the agreed goal. `GOAL.md` was not edited. Nothing was pushed.

The comparison point is the local copy saved before this goal work, in `/workspace/roleflow-baseline`. Earlier local fixes are not repeated here.

| Item | Type | What was decided or found | Status |
| --- | --- | --- | --- |
| Greeting by visitor time | Goal | Use the visitor IP timezone. If that lookup fails, use the browser timezone, then the server hour. This is only for the greeting. | Built and checked |
| Missing name | Issue | Signed-out dashboard said “there” because upload did not ask for a name. | Name field added on upload. Dashboard showed “GOOD MORNING Jane” after the name was saved. |
| Preferred job location | Decision | Preferred location is the job location wanted, not the visitor’s timezone. Someone in Ahmedabad can search California. | Required on job matching. Upload and the jobs page both have the field. |
| Germany-only jobs | Issue | Arbeitnow was the only source, and the first 40 jobs were kept with no location filter. | Himalayas, Jobicy, Remotive, Remote OK and Arbeitnow are collected, then filtered by the preferred location. |
| Legal sources | Decision | Use sources that allow this access. Do not scrape sites that forbid it. | Only the public job APIs above are called. A failed source is skipped and listed in `sources_skipped`. |
| Across sectors | Decision | Search should cover the preferred location across sectors, then rank by the resume. | A finance resume in Mumbai returned finance roles. A biotechnology resume in Mumbai and California returned life-science roles. |
| US matched Amsterdam | Issue | The location term “us” matched inside “Amsterdam”, so Amsterdam jobs appeared for California. | Location terms now match whole words. Amsterdam no longer appears for California. |
| Relevant jobs dropped before ranking | Issue | Jobs were sorted by location and cut to 120 before resume scoring. Biotechnology listings from Himalayas were after that cut. | The candidate list is kept up to 250, and resume scoring chooses the top 6. California then returned biotechnology and life-science roles. |
| Long country lists | Issue | Some listings store more than 100 countries, which is hard to read on a card. | A long list is shown as “Open to United States, and other locations” or the matching country. |
| Remote search missed remote biotech roles | Issue | Some remote roles say “Location: Remote” in the description, not in the location field. Searching “Remote biotechnology” also returned fewer biotechnology roles than searching “biotechnology”. | A remote search also accepts a description that states the role is remote, and it searches the resume sector directly. |
| German gender marker | Issue | Titles can include “(m/f/d)” or “(m/f/x)”. | Those markers are removed from the displayed title. The listing itself is kept. |
| Weak local advice | Issue | With no model key, advice was word matching. The suggested interview answer added a sentence about “the skills the question is asking about”. | Local advice now talks about skills and the person’s answer. The suggested answer keeps what the person said and asks them to add the result or what they learned. A real model is still better. |
| Free model fallback | Blocker | No `GROQ_API_KEY` or `OPENROUTER_API_KEY` is set on this computer. `GET /` reports `free_models_ready: 0`. | The router is in the code, but a real free-model answer was not tested. The local review is what ran. |
| Live site | Blocker | The hosted frontend and backend still have the earlier CORS and AI failures. | Not changed, because pushing and deploying were not allowed. |
| Frontend design | Decision | Keep the design. Only small fields and text may change. | Added name and preferred-location fields, and changed the greeting text. No redesign. |
| Open source, no user keys | Decision | People using Roleflow should not need to know about API keys. Keys stay on the server. | No key field was added to the site. |

### Checks that were run

- `GET /greeting?timezone=Asia/Kolkata` on localhost returned Good afternoon, hour 12, source browser. Localhost is not a public IP, so the browser timezone is the fallback.
- `GET /greeting` with `X-Forwarded-For: 8.8.8.8` returned Good evening, hour 22, `America/Los_Angeles`, source ip.
- Earlier in this work, `X-Forwarded-For: 49.36.0.1` returned Asia/Kolkata from the IP lookup, and `timezone=Europe/Berlin` returned Good morning, hour 7, source browser.
- In the browser, upload saved `roleflowName` as Jane Doe and `preferredLocation` as California. The dashboard then showed “GOOD MORNING Jane”. The browser timezone in that session was UTC, so morning matched UTC.
- The jobs page filled the preferred location with California. California results in the browser were biotechnology and life-science roles, plus California Organizer.
- Mumbai results in the browser included Clinical Sales Specialist in Mumbai, Cell Culture Sales Specialist in India, and biotechnology roles open to India.
- A missing preferred location returns “Add the job location you want, such as Mumbai or California.”
- The frontend production build completed.
- Interview suggested answer now reads: “I worked on a lab project where I used PCR and analysed the data in Python. I would finish by saying what the result was, or what I learned from doing it.”
- Rejection check for a lab-assistant job named documentation as not clearly shown, and did not list filler words such as hiring or know.

### Before and after screenshots

Each image names the file and folder. Red lines starting with `-` are before. Green lines starting with `+` are after. The `@@` line gives the line numbers.

- `backend__greeting_py_1_1.png`

![Before and after for backend__greeting_py_1_1.png](fix-shots/backend__greeting_py_1_1.png)

- `backend__greeting_py_1_2.png`

![Before and after for backend__greeting_py_1_2.png](fix-shots/backend__greeting_py_1_2.png)

- `backend__job_sources_py_1_1.png`

![Before and after for backend__job_sources_py_1_1.png](fix-shots/backend__job_sources_py_1_1.png)

- `backend__job_sources_py_1_2.png`

![Before and after for backend__job_sources_py_1_2.png](fix-shots/backend__job_sources_py_1_2.png)

- `backend__job_sources_py_1_3.png`

![Before and after for backend__job_sources_py_1_3.png](fix-shots/backend__job_sources_py_1_3.png)

- `backend__job_sources_py_1_4.png`

![Before and after for backend__job_sources_py_1_4.png](fix-shots/backend__job_sources_py_1_4.png)

- `backend__job_sources_py_1_5.png`

![Before and after for backend__job_sources_py_1_5.png](fix-shots/backend__job_sources_py_1_5.png)

- `backend__job_sources_py_1_6.png`

![Before and after for backend__job_sources_py_1_6.png](fix-shots/backend__job_sources_py_1_6.png)

- `backend__job_sources_py_1_7.png`

![Before and after for backend__job_sources_py_1_7.png](fix-shots/backend__job_sources_py_1_7.png)

- `backend__main_py_10_1.png`

![Before and after for backend__main_py_10_1.png](fix-shots/backend__main_py_10_1.png)

- `backend__main_py_11_1.png`

![Before and after for backend__main_py_11_1.png](fix-shots/backend__main_py_11_1.png)

- `backend__main_py_11_2.png`

![Before and after for backend__main_py_11_2.png](fix-shots/backend__main_py_11_2.png)

- `backend__main_py_12_1.png`

![Before and after for backend__main_py_12_1.png](fix-shots/backend__main_py_12_1.png)

- `backend__main_py_13_1.png`

![Before and after for backend__main_py_13_1.png](fix-shots/backend__main_py_13_1.png)

- `backend__main_py_14_1.png`

![Before and after for backend__main_py_14_1.png](fix-shots/backend__main_py_14_1.png)

- `backend__main_py_15_1.png`

![Before and after for backend__main_py_15_1.png](fix-shots/backend__main_py_15_1.png)

- `backend__main_py_16_1.png`

![Before and after for backend__main_py_16_1.png](fix-shots/backend__main_py_16_1.png)

- `backend__main_py_1_1.png`

![Before and after for backend__main_py_1_1.png](fix-shots/backend__main_py_1_1.png)

- `backend__main_py_2_1.png`

![Before and after for backend__main_py_2_1.png](fix-shots/backend__main_py_2_1.png)

- `backend__main_py_3_1.png`

![Before and after for backend__main_py_3_1.png](fix-shots/backend__main_py_3_1.png)

- `backend__main_py_4_1.png`

![Before and after for backend__main_py_4_1.png](fix-shots/backend__main_py_4_1.png)

- `backend__main_py_5_1.png`

![Before and after for backend__main_py_5_1.png](fix-shots/backend__main_py_5_1.png)

- `backend__main_py_6_1.png`

![Before and after for backend__main_py_6_1.png](fix-shots/backend__main_py_6_1.png)

- `backend__main_py_6_2.png`

![Before and after for backend__main_py_6_2.png](fix-shots/backend__main_py_6_2.png)

- `backend__main_py_7_1.png`

![Before and after for backend__main_py_7_1.png](fix-shots/backend__main_py_7_1.png)

- `backend__main_py_8_1.png`

![Before and after for backend__main_py_8_1.png](fix-shots/backend__main_py_8_1.png)

- `backend__main_py_9_1.png`

![Before and after for backend__main_py_9_1.png](fix-shots/backend__main_py_9_1.png)

- `backend__model_router_py_1_1.png`

![Before and after for backend__model_router_py_1_1.png](fix-shots/backend__model_router_py_1_1.png)

- `backend__model_router_py_1_2.png`

![Before and after for backend__model_router_py_1_2.png](fix-shots/backend__model_router_py_1_2.png)

- `backend__model_router_py_1_3.png`

![Before and after for backend__model_router_py_1_3.png](fix-shots/backend__model_router_py_1_3.png)

- `backend__model_router_py_1_4.png`

![Before and after for backend__model_router_py_1_4.png](fix-shots/backend__model_router_py_1_4.png)

- `backend__model_router_py_1_5.png`

![Before and after for backend__model_router_py_1_5.png](fix-shots/backend__model_router_py_1_5.png)

- `frontend__src__pages__Dashboard_jsx_1_1.png`

![Before and after for frontend__src__pages__Dashboard_jsx_1_1.png](fix-shots/frontend__src__pages__Dashboard_jsx_1_1.png)

- `frontend__src__pages__Dashboard_jsx_2_1.png`

![Before and after for frontend__src__pages__Dashboard_jsx_2_1.png](fix-shots/frontend__src__pages__Dashboard_jsx_2_1.png)

- `frontend__src__pages__Dashboard_jsx_3_1.png`

![Before and after for frontend__src__pages__Dashboard_jsx_3_1.png](fix-shots/frontend__src__pages__Dashboard_jsx_3_1.png)

- `frontend__src__pages__Dashboard_jsx_4_1.png`

![Before and after for frontend__src__pages__Dashboard_jsx_4_1.png](fix-shots/frontend__src__pages__Dashboard_jsx_4_1.png)

- `frontend__src__pages__JobMatches_jsx_1_1.png`

![Before and after for frontend__src__pages__JobMatches_jsx_1_1.png](fix-shots/frontend__src__pages__JobMatches_jsx_1_1.png)

- `frontend__src__pages__JobMatches_jsx_2_1.png`

![Before and after for frontend__src__pages__JobMatches_jsx_2_1.png](fix-shots/frontend__src__pages__JobMatches_jsx_2_1.png)

- `frontend__src__pages__JobMatches_jsx_3_1.png`

![Before and after for frontend__src__pages__JobMatches_jsx_3_1.png](fix-shots/frontend__src__pages__JobMatches_jsx_3_1.png)

- `frontend__src__pages__Upload_jsx_1_1.png`

![Before and after for frontend__src__pages__Upload_jsx_1_1.png](fix-shots/frontend__src__pages__Upload_jsx_1_1.png)

- `frontend__src__pages__Upload_jsx_2_1.png`

![Before and after for frontend__src__pages__Upload_jsx_2_1.png](fix-shots/frontend__src__pages__Upload_jsx_2_1.png)

- `frontend__src__pages__Upload_jsx_3_1.png`

![Before and after for frontend__src__pages__Upload_jsx_3_1.png](fix-shots/frontend__src__pages__Upload_jsx_3_1.png)


## Fresh review from a non-technical user

27 December 2026. The same exercise as the earlier review: a biotechnology student used the new local setup at `http://127.0.0.1:5173`, starting with a cleared browser. The local files were not changed for this review, and nothing was pushed.

She uploaded the Jane Doe biotechnology resume, entered the name Jane Doe, and set the preferred job location to Mumbai. She later changed that location to California. She used interview practice, rejection autopsy, and the dream-job roadmap, and opened About, Contact, Privacy, Terms, and Log in.

What felt better than the earlier review:

- The dashboard said “Good morning Jane”, not “Good morning there”.
- Mumbai job matches were in India, including Mumbai and Ahmedabad life-science sales roles and biotechnology roles open to India. They were not a page of Germany jobs.
- Changing the preferred location to California returned United States biotechnology and life-science roles.
- “Why this fits” said her resume shows biotechnology. The skill to develop on the first card was sales, not leftover words like “intern” or “months”.
- The rejection check for a lab assistant job said documentation was not clearly shown. It did not say she was missing “hiring”, “know”, “lab”, or “assistant”.
- The dream-job fit was 50%, not 10%, and it did not tell her to study the basics of “research, associate, biotech, company”.

What still felt wrong:

- The dashboard still shows 11 words and 114 characters, which does not say whether the resume is good.
- Several Mumbai matches are sales jobs, and one is “Canada PR (Non Voice)”, which is about checking records, not biotechnology work she would apply for.
- The job descriptions are real listing text, but many start with company marketing, and the cards still sit under example jobs for a backend developer, a frontend engineer, and a data analyst.
- The interview score was 6/10. The feedback no longer describes the review method, but the suggested better answer repeats her answer and then says she would finish by saying the result or what she learned. It does not write that stronger answer.
- The dream-job plan still treats “research” as the gap, even though she is a biotechnology student with PCR and data analysis.
- On the interview page, the top menu sits over the General, Behavioral, Technical, and Leadership buttons.
- The browser used for this review was on UTC, and the greeting was morning. That matches UTC morning. It does not show what an India visitor would see from an IP lookup, because this local visit has no public IP.

Overall: she can get through every feature, and the name and location problems from last time are mostly fixed. She would trust the rejection check more than before. She still would not fully trust the job list or the suggested interview answer for a real application.

## Review fixes after the fresh non-technical review

27 December 2026. Local branch `local-roleflow-fixes`. Nothing was pushed. The server still has no Groq or OpenRouter key, so these checks used the keyword fallback.

| Item | What was wrong | What changed | Result checked |
| --- | --- | --- | --- |
| Resume summary | Dashboard showed 11 words and 114 characters. | `frontend/src/pages/Dashboard.jsx` now shows the field, the skills named, and what is thin. | Dashboard shows Biotechnology; PCR, data analysis, Python; No results or numbers. Very short. |
| Job field fit | Mumbai results included sales roles and Canada PR (Non Voice). | `backend/main.py` judges the job title against the resume field, drops sales titles for a biotechnology resume, drops senior titles and PhD titles for a student, and does not fill six cards with weak matches. | Mumbai returned 2 biotechnology roles. California returned 3. Sales and Canada PR were not in those lists. A software resume still returned Python developer roles. A sales resume still returned sales roles. |
| Job descriptions | Cards started with company marketing. | `backend/job_sources.py` keeps the full description. `backend/main.py` starts the card at the role text. | Cards start at Position, the role title, or the role overview. |
| Example cards | Example backend, frontend, and data analyst cards stayed above real matches. | `frontend/src/pages/JobMatches.jsx` hides those example cards once real matches are shown. | Mumbai and California result pages no longer show the example cards. |
| Interview answer | Suggested answer repeated her answer and said she would finish by naming a result. | `backend/main.py` keeps her words and adds a place to insert the real result. It does not invent one. The model prompt says the same. | Suggested answer: her sentence, then “[Add the result of that work, or what you learned. Use only what actually happened.]” |
| Dream-job gap | Plan treated “research” as a missing skill. | `backend/main.py` says the resume already shows biotechnology, PCR, and data analysis, and asks for proof of research work. | Month 1-2 says that. The goal no longer says “missing pieces” for this case. |
| Interview menu | Review said the top menu sat over General, Behavioral, Technical, and Leadership. | `frontend/src/pages/InterviewPractice.jsx` scroll margin changed from 5rem to 6.5rem. | After Start practising, the General button top was 104px and the menu bottom was 65px, so the buttons were below the menu. |
| Greeting | Local review used UTC browser time. | No greeting code change. | Localhost with browser UTC returned Good morning, source browser. Localhost with browser Asia/Kolkata returned Good afternoon, source browser. A forwarded public IP, which ipwho.is placed in Bhubaneswar, Asia/Kolkata, returned Good afternoon, source ip, while the browser timezone was UTC. |

### Before and after screenshots of these code changes

Each image names the file, the folder, the change number, and the line numbers. Red is before. Green is after.

- File image: `review_backend__job_sources_py_1_1.png`

![Before and after for review_backend__job_sources_py_1_1.png](fix-shots/review_backend__job_sources_py_1_1.png)

- File image: `review_backend__main_py_10_1.png`

![Before and after for review_backend__main_py_10_1.png](fix-shots/review_backend__main_py_10_1.png)

- File image: `review_backend__main_py_11_1.png`

![Before and after for review_backend__main_py_11_1.png](fix-shots/review_backend__main_py_11_1.png)

- File image: `review_backend__main_py_1_1.png`

![Before and after for review_backend__main_py_1_1.png](fix-shots/review_backend__main_py_1_1.png)

- File image: `review_backend__main_py_2_1.png`

![Before and after for review_backend__main_py_2_1.png](fix-shots/review_backend__main_py_2_1.png)

- File image: `review_backend__main_py_3_1.png`

![Before and after for review_backend__main_py_3_1.png](fix-shots/review_backend__main_py_3_1.png)

- File image: `review_backend__main_py_3_2.png`

![Before and after for review_backend__main_py_3_2.png](fix-shots/review_backend__main_py_3_2.png)

- File image: `review_backend__main_py_4_1.png`

![Before and after for review_backend__main_py_4_1.png](fix-shots/review_backend__main_py_4_1.png)

- File image: `review_backend__main_py_4_2.png`

![Before and after for review_backend__main_py_4_2.png](fix-shots/review_backend__main_py_4_2.png)

- File image: `review_backend__main_py_4_3.png`

![Before and after for review_backend__main_py_4_3.png](fix-shots/review_backend__main_py_4_3.png)

- File image: `review_backend__main_py_5_1.png`

![Before and after for review_backend__main_py_5_1.png](fix-shots/review_backend__main_py_5_1.png)

- File image: `review_backend__main_py_6_1.png`

![Before and after for review_backend__main_py_6_1.png](fix-shots/review_backend__main_py_6_1.png)

- File image: `review_backend__main_py_7_1.png`

![Before and after for review_backend__main_py_7_1.png](fix-shots/review_backend__main_py_7_1.png)

- File image: `review_backend__main_py_8_1.png`

![Before and after for review_backend__main_py_8_1.png](fix-shots/review_backend__main_py_8_1.png)

- File image: `review_backend__main_py_9_1.png`

![Before and after for review_backend__main_py_9_1.png](fix-shots/review_backend__main_py_9_1.png)

- File image: `review_frontend__src__pages__Dashboard_jsx_1_1.png`

![Before and after for review_frontend__src__pages__Dashboard_jsx_1_1.png](fix-shots/review_frontend__src__pages__Dashboard_jsx_1_1.png)

- File image: `review_frontend__src__pages__Dashboard_jsx_2_1.png`

![Before and after for review_frontend__src__pages__Dashboard_jsx_2_1.png](fix-shots/review_frontend__src__pages__Dashboard_jsx_2_1.png)

- File image: `review_frontend__src__pages__Dashboard_jsx_3_1.png`

![Before and after for review_frontend__src__pages__Dashboard_jsx_3_1.png](fix-shots/review_frontend__src__pages__Dashboard_jsx_3_1.png)

- File image: `review_frontend__src__pages__InterviewPractice_jsx_1_1.png`

![Before and after for review_frontend__src__pages__InterviewPractice_jsx_1_1.png](fix-shots/review_frontend__src__pages__InterviewPractice_jsx_1_1.png)

- File image: `review_frontend__src__pages__JobMatches_jsx_1_1.png`

![Before and after for review_frontend__src__pages__JobMatches_jsx_1_1.png](fix-shots/review_frontend__src__pages__JobMatches_jsx_1_1.png)

- File image: `review_frontend__src__pages__JobMatches_jsx_2_1.png`

![Before and after for review_frontend__src__pages__JobMatches_jsx_2_1.png](fix-shots/review_frontend__src__pages__JobMatches_jsx_2_1.png)

### Screen before and after

**Dashboard before**

![Dashboard before](fix-shots/review3/before-dashboard.png)

**Dashboard after**

![Dashboard after](fix-shots/review3/after-dashboard.png)

**Mumbai jobs before**

![Mumbai jobs before](fix-shots/review3/before-jobs-mumbai.png)

**Mumbai jobs after**

![Mumbai jobs after](fix-shots/review3/after-jobs-mumbai.png)

**California jobs before**

![California jobs before](fix-shots/review3/before-jobs-california.png)

**California jobs after**

![California jobs after](fix-shots/review3/after-jobs-california.png)

**Interview before**

![Interview before](fix-shots/review3/before-interview.png)

**Interview after, category buttons**

![Interview after, category buttons](fix-shots/review3/after-interview.png)

**Interview after, suggested answer**

![Interview after, suggested answer](fix-shots/review3/after-interview-suggested.png)

**Dream job before**

![Dream job before](fix-shots/review3/before-dream.png)

**Dream job after**

![Dream job after](fix-shots/review3/after-dream.png)

**Rejection check after these fixes**

![Rejection check after these fixes](fix-shots/review3/after-rejection.png)

### Fresh check after these fixes

This is not yet the dream Roleflow. The local keyword path is better on the points above, but the written advice is still the fallback, because no server model key is present. The model fallback has not answered. The suggested interview answer leaves a blank for the result instead of writing a stronger answer. Mumbai matches are remote biotechnology roles open to India, not roles located in Mumbai itself. The live site is unchanged.

## Fixes for the remaining gaps after the review fixes

27 December 2026. Local branch `local-roleflow-fixes`. Nothing was pushed. No Groq or OpenRouter key is set, so the advice below is still the keyword fallback.

| Item | What was wrong | What changed | Result checked |
| --- | --- | --- | --- |
| Interview suggested answer | The suggested answer kept her sentence and added a bracketed place for the result. It did not rewrite the answer. | `backend/main.py`, folder `backend`. `stronger_answer` splits “I worked on a lab project where I used…” into two sentences, and for “Tell me about yourself” starts with “About who I am and my background, here is one example from my work.” The instruction to add a result stays in the improvements, not inside the suggested answer. It does not invent a result. | Suggested answer: “About who I am and my background, here is one example from my work. I worked on a lab project. I used PCR and analysed the data in Python.” |
| Rejection check | For a research associate job, the rejection check said the resume does not clearly show research. | `backend/main.py`, folder `backend`. If the resume already shows a related life-science field, “research” is treated as proof that is not shown yet, not as a missing field. Documentation is still named when the job asks for it and the resume does not. | Primary reason: “The resume already shows biotechnology, PCR, data analysis. It does not yet show proof of research work, and it does not clearly show: documentation.” |
| Dream-job month 5 | The plan said to add the project with a measurable result, which can push a number the person does not have. | `backend/main.py`, folder `backend`. Month 5-6 now says to add the result actually got, and not to add a number that is not real. | Month 5-6: “Add the project to the resume with the result you actually got. Do not add a number you do not have.” |
| Location label | Mumbai and California matches were remote roles open to India or the United States. The city was not named, and the page did not say that. | `backend/main.py` adds Remote when the listing says Location: Remote, and puts the preferred city on the card when the title or location names that city. `frontend/src/pages/JobMatches.jsx`, folder `frontend/src/pages`, shows a note when none of the close matches name the preferred place. A software search for Mumbai now also keeps “React.JS - Mumbai”, because React titles count as software. | Mumbai biotechnology cards say “Remote · Open to India, and other locations”. The page says none of these close matches name Mumbai. A software resume for Mumbai returned “React.JS - Mumbai” labeled “Mumbai · India”, and no such note. A sales resume for Mumbai returned Mumbai sales titles labeled with Mumbai. |
| AI-review listings | The biotechnology matches are Mercor and SME Careers contracts that review AI-generated content. The titles look like research jobs, and one was scored 10/10. | `backend/main.py`, folder `backend`. When the listing text says it reviews AI-generated content, model grading, or training data, the card starts with “This listing is contract work reviewing or writing AI training content. It is not a lab job.” The local score for that kind of listing is capped at 6. | Both Mumbai biotechnology cards and all three California biotechnology cards start with that sentence and show 6/10. A software Mumbai search was not given that sentence. “React.JS - Mumbai” stayed 10/10. |
| California location filter | A California search listed India as a location filter, even when the returned cards were open to the United States. | `frontend/src/pages/JobMatches.jsx`, folder `frontend/src/pages`. India is offered as a filter only when a returned job location names India or an Indian city. | California location options were “All locations”, “Remote”, and “Open to United States, and other locations”. Mumbai still offered India. |

### Before and after screenshots of these code changes

Each image names the file, the folder, the change number, and the line numbers. Red is before. Green is after.

- File image: `gap_backend__main_py_1_1.png`

![Before and after for gap_backend__main_py_1_1.png](fix-shots/gap_backend__main_py_1_1.png)

- File image: `gap_backend__main_py_1_2.png`

![Before and after for gap_backend__main_py_1_2.png](fix-shots/gap_backend__main_py_1_2.png)

- File image: `gap_backend__main_py_2_1.png`

![Before and after for gap_backend__main_py_2_1.png](fix-shots/gap_backend__main_py_2_1.png)

- File image: `gap_backend__main_py_3_1.png`

![Before and after for gap_backend__main_py_3_1.png](fix-shots/gap_backend__main_py_3_1.png)

- File image: `gap_backend__main_py_3_2.png`

![Before and after for gap_backend__main_py_3_2.png](fix-shots/gap_backend__main_py_3_2.png)

- File image: `gap_backend__main_py_4_1.png`

![Before and after for gap_backend__main_py_4_1.png](fix-shots/gap_backend__main_py_4_1.png)

- File image: `gap_backend__main_py_5_1.png`

![Before and after for gap_backend__main_py_5_1.png](fix-shots/gap_backend__main_py_5_1.png)

- File image: `gap_backend__main_py_6_1.png`

![Before and after for gap_backend__main_py_6_1.png](fix-shots/gap_backend__main_py_6_1.png)

- File image: `gap_backend__main_py_6_2.png`

![Before and after for gap_backend__main_py_6_2.png](fix-shots/gap_backend__main_py_6_2.png)

- File image: `gap_backend__main_py_6_3.png`

![Before and after for gap_backend__main_py_6_3.png](fix-shots/gap_backend__main_py_6_3.png)

- File image: `gap_backend__main_py_7_1.png`

![Before and after for gap_backend__main_py_7_1.png](fix-shots/gap_backend__main_py_7_1.png)

- File image: `gap_backend__main_py_8_1.png`

![Before and after for gap_backend__main_py_8_1.png](fix-shots/gap_backend__main_py_8_1.png)

- File image: `gap_backend__main_py_8_2.png`

![Before and after for gap_backend__main_py_8_2.png](fix-shots/gap_backend__main_py_8_2.png)

- File image: `gap_backend__main_py_9_1.png`

![Before and after for gap_backend__main_py_9_1.png](fix-shots/gap_backend__main_py_9_1.png)

- File image: `gap_backend__main_py_10_1.png`

![Before and after for gap_backend__main_py_10_1.png](fix-shots/gap_backend__main_py_10_1.png)

- File image: `gap_backend__main_py_11_1.png`

![Before and after for gap_backend__main_py_11_1.png](fix-shots/gap_backend__main_py_11_1.png)

- File image: `gap_backend__main_py_12_1.png`

![Before and after for gap_backend__main_py_12_1.png](fix-shots/gap_backend__main_py_12_1.png)

- File image: `gap_backend__main_py_13_1.png`

![Before and after for gap_backend__main_py_13_1.png](fix-shots/gap_backend__main_py_13_1.png)

- File image: `gap_frontend__src__pages__JobMatches_jsx_1_1.png`

![Before and after for gap_frontend__src__pages__JobMatches_jsx_1_1.png](fix-shots/gap_frontend__src__pages__JobMatches_jsx_1_1.png)

- File image: `gap_frontend__src__pages__JobMatches_jsx_2_1.png`

![Before and after for gap_frontend__src__pages__JobMatches_jsx_2_1.png](fix-shots/gap_frontend__src__pages__JobMatches_jsx_2_1.png)

- File image: `gap_frontend__src__pages__JobMatches_jsx_3_1.png`

![Before and after for gap_frontend__src__pages__JobMatches_jsx_3_1.png](fix-shots/gap_frontend__src__pages__JobMatches_jsx_3_1.png)

- File image: `gap_frontend__src__pages__JobMatches_jsx_4_1.png`

![Before and after for gap_frontend__src__pages__JobMatches_jsx_4_1.png](fix-shots/gap_frontend__src__pages__JobMatches_jsx_4_1.png)

### Screen before and after

**Mumbai jobs before this round**

![Mumbai jobs before this round](fix-shots/gap4/before-jobs-mumbai.png)

**Mumbai jobs after, location note**

![Mumbai jobs after, location note](fix-shots/gap4/after-jobs-mumbai-note.png)

**Mumbai jobs after, cards**

![Mumbai jobs after, cards](fix-shots/gap4/after-jobs-mumbai.png)

**California jobs before this round**

![California jobs before this round](fix-shots/gap4/before-jobs-california.png)

**California jobs after, location note**

![California jobs after, location note](fix-shots/gap4/after-jobs-california-note.png)

**California jobs after, cards**

![California jobs after, cards](fix-shots/gap4/after-jobs-california.png)

**Interview suggested answer before this round**

![Interview suggested answer before this round](fix-shots/gap4/before-interview-suggested.png)

**Interview suggested answer after this round**

![Interview suggested answer after this round](fix-shots/gap4/after-interview-suggested.png)

**Rejection check before this round**

![Rejection check before this round](fix-shots/gap4/before-rejection.png)

**Rejection check after this round**

![Rejection check after this round](fix-shots/gap4/after-rejection.png)

**Dream job before this round**

![Dream job before this round](fix-shots/gap4/before-dream.png)

**Dream job after, month 5-6**

![Dream job after, month 5-6](fix-shots/gap4/after-dream.png)

### Fresh check after these fixes

This is still not the dream Roleflow, including apart from the server-side model check.

The suggested interview answer is rewritten from her own words and tied to “tell me about yourself”. It does not include a result, because the result was not in what she said. The improvements still ask her to end with a result or what she learned.

The Mumbai and California biotechnology matches are labeled as remote, as not located in that place, and as AI-training contract work. The allowed sources checked here did not return a biotechnology lab job located in Mumbai for this resume. Labeling that honestly is not the same as finding those jobs.

The written advice is still the keyword fallback. The model fallback has not answered, because no server key is present. The live site is unchanged.

## Job-result quality fixes

27 December 2026. Local branch `local-roleflow-fixes`. Nothing was pushed. No Groq or OpenRouter key is set, so written advice is still the keyword fallback.

| Item | What was wrong | What changed | Result checked |
| --- | --- | --- | --- |
| City job matches | A Mumbai or California search for the biotechnology resume returned remote AI-content contracts that did not name that city. | `backend/main.py`, folder `backend`. A city or state search now keeps a listing only when the title or location names that place. For a life-science resume, a city search also drops listings that review AI training content. | Mumbai and California biotechnology searches now show “No close matches came back”. They no longer show the Mercor AI-content contracts. |
| India city listings | Accounting and sales searches for Mumbai had few listings located in Mumbai. The earlier sources are mostly remote boards. | `backend/job_sources.py`, folder `backend`. Added the public EmployAlert jobs API, which needs no key. It searches the preferred city. Agency listings keep the company label EmployAlert gives, including “recruiting for a confidential client”. | An accounting student resume for Mumbai returned “Entry-Level Accountant in Mumbai – Full-Time” and “Hiring Accounts & Taxation Executive in Mumbai”, both located in Mumbai, Maharashtra, India. EmployAlert’s current Mumbai listings did not include a biotechnology lab job. |
| Duplicate finance titles | India accounting results included “PUBLIC:” and “Job Template:” copies of the same Sutherland role. | `backend/job_sources.py` treats those prefixes as the same title when removing duplicates. `backend/main.py` removes those prefixes from the displayed title. | The India accounting search no longer showed the PUBLIC or Job Template copies. |
| Senior abbreviation | “Sr Accounting Specialist” could stay in a student search because the senior check looked for “senior”, not “Sr”. | `backend/main.py`, folder `backend`. The student senior check now includes `sr`. | Mumbai accounting results for the accounting student were the entry-level accountant and the accounts executive. Neither is a senior title. |
| Interview feedback | “Tell me about yourself” was told to tie the answer back to the question. A challenge answer about a failed PCR was told to add a concrete example. The suggested answer started with “About who I am and my background”. | `backend/main.py` and `frontend/src/pages/InterviewPractice.jsx`. A first-person answer is not told to tie itself back. A described failure counts as an example. The interview request now sends the saved resume. If the resume says biotechnology student, the suggested answer starts with “I am a biotechnology student.” | Suggested answer: “I am a biotechnology student. I worked on a lab project. I used PCR and analysed the data in Python.” The remaining improvement is “End with a result or what you learned.” |

### Before and after screenshots of these code changes

Each image names the file, the folder, the change number, and the line numbers. Red is before. Green is after.

- File `quality_backend__job_sources_py_1_1.png`, folder `fix-shots/quality`

![quality_backend__job_sources_py_1_1.png](fix-shots/quality/quality_backend__job_sources_py_1_1.png)

- File `quality_backend__job_sources_py_1_2.png`, folder `fix-shots/quality`

![quality_backend__job_sources_py_1_2.png](fix-shots/quality/quality_backend__job_sources_py_1_2.png)

- File `quality_backend__job_sources_py_2_1.png`, folder `fix-shots/quality`

![quality_backend__job_sources_py_2_1.png](fix-shots/quality/quality_backend__job_sources_py_2_1.png)

- File `quality_backend__job_sources_py_3_1.png`, folder `fix-shots/quality`

![quality_backend__job_sources_py_3_1.png](fix-shots/quality/quality_backend__job_sources_py_3_1.png)

- File `quality_backend__main_py_10_1.png`, folder `fix-shots/quality`

![quality_backend__main_py_10_1.png](fix-shots/quality/quality_backend__main_py_10_1.png)

- File `quality_backend__main_py_11_1.png`, folder `fix-shots/quality`

![quality_backend__main_py_11_1.png](fix-shots/quality/quality_backend__main_py_11_1.png)

- File `quality_backend__main_py_1_1.png`, folder `fix-shots/quality`

![quality_backend__main_py_1_1.png](fix-shots/quality/quality_backend__main_py_1_1.png)

- File `quality_backend__main_py_2_1.png`, folder `fix-shots/quality`

![quality_backend__main_py_2_1.png](fix-shots/quality/quality_backend__main_py_2_1.png)

- File `quality_backend__main_py_3_1.png`, folder `fix-shots/quality`

![quality_backend__main_py_3_1.png](fix-shots/quality/quality_backend__main_py_3_1.png)

- File `quality_backend__main_py_4_1.png`, folder `fix-shots/quality`

![quality_backend__main_py_4_1.png](fix-shots/quality/quality_backend__main_py_4_1.png)

- File `quality_backend__main_py_5_1.png`, folder `fix-shots/quality`

![quality_backend__main_py_5_1.png](fix-shots/quality/quality_backend__main_py_5_1.png)

- File `quality_backend__main_py_6_1.png`, folder `fix-shots/quality`

![quality_backend__main_py_6_1.png](fix-shots/quality/quality_backend__main_py_6_1.png)

- File `quality_backend__main_py_7_1.png`, folder `fix-shots/quality`

![quality_backend__main_py_7_1.png](fix-shots/quality/quality_backend__main_py_7_1.png)

- File `quality_backend__main_py_7_2.png`, folder `fix-shots/quality`

![quality_backend__main_py_7_2.png](fix-shots/quality/quality_backend__main_py_7_2.png)

- File `quality_backend__main_py_8_1.png`, folder `fix-shots/quality`

![quality_backend__main_py_8_1.png](fix-shots/quality/quality_backend__main_py_8_1.png)

- File `quality_backend__main_py_9_1.png`, folder `fix-shots/quality`

![quality_backend__main_py_9_1.png](fix-shots/quality/quality_backend__main_py_9_1.png)

- File `quality_frontend__src__pages__InterviewPractice_jsx_1_1.png`, folder `fix-shots/quality`

![quality_frontend__src__pages__InterviewPractice_jsx_1_1.png](fix-shots/quality/quality_frontend__src__pages__InterviewPractice_jsx_1_1.png)

### Screen before and after

**Mumbai biotechnology jobs before this round**

![Mumbai biotechnology jobs before this round](fix-shots/quality/before-jobs-mumbai.png)

**Mumbai biotechnology jobs after this round**

![Mumbai biotechnology jobs after this round](fix-shots/quality/after-jobs-mumbai.png)

**California biotechnology jobs before this round**

![California biotechnology jobs before this round](fix-shots/quality/before-jobs-california.png)

**California biotechnology jobs after this round**

![California biotechnology jobs after this round](fix-shots/quality/after-jobs-california.png)

**Mumbai accounting jobs after this round**

![Mumbai accounting jobs after this round](fix-shots/quality/after-jobs-finance-mumbai.png)

**Mumbai software jobs after this round**

![Mumbai software jobs after this round](fix-shots/quality/after-jobs-software-mumbai.png)

**Remote biotechnology jobs after this round**

![Remote biotechnology jobs after this round](fix-shots/quality/after-jobs-remote.png)

**Interview suggested answer before this round**

![Interview suggested answer before this round](fix-shots/quality/before-interview.png)

**Interview suggested answer after this round**

![Interview suggested answer after this round](fix-shots/quality/after-interview.png)

### Fresh check after these fixes

This is still not the dream Roleflow, including apart from the server-side model check.

The Mumbai and California biotechnology searches no longer show the remote AI-content contracts. They show that no close match came back. That is more honest, and it is not the same as finding a biotechnology lab job located in that city. The allowed sources checked here still did not return one.

A remote biotechnology search still returns the two Mercor AI-content contracts, labeled as not a lab job and scored 6/10. An India biotechnology search still returns those same contracts.

The written advice is still the keyword fallback. Login, Google sign-in, the signed-in profile, and voice recording are still untested with a real account or microphone. The live site is unchanged.

## Worldwide job search round

27 December 2026. Local only. Not committed and not pushed. No Groq or OpenRouter key is set, so advice still uses the local keyword fallback.

This round includes the earlier uncommitted source changes and the advisor patch, plus the follow-up fixes after checking that patch. The code images compare the working files with the last local commit `0cb9124`.

| Item | What was wrong | What changed | Result checked |
| --- | --- | --- | --- |
| Place reading | "Toronto, Canada" returned no close matches. Only a short list of places was known. | `backend/places.py` and `backend/data/admin1CodesASCII.txt` read cities, regions, countries and Remote from GeoNames data. | "Toronto, Canada" is understood as Toronto, Canada. It still returns no confirmed biotechnology match in Toronto. |
| Wrong-field jobs | London showed Adobe and Spotify research-scientist roles. New York showed a Deutsche Bank semiconductor role and a US Bancorp energy role. Toronto showed Waabi research-scientist roles. | `backend/matching.py` requires life-science evidence before a shared title such as Research Scientist is kept. | London now shows 2 clinical roles. New York now shows 3 roles in New York City. Toronto no longer shows the Waabi roles, and it shows no confirmed match. |
| Broken BioTecNika titles | Mumbai showed "Officer Field: Microbiology Experience Required: 1 to 3 years". India and Remote showed blog titles ending in Apply Online Here or Apply Now. | `backend/job_sources.py` reads Position Title, and joins Field when the position is only Officer. | Mumbai no longer shows the Ciron title. India shows "Junior Executive, Manufacturing" and "Scientist – Antibody Drug Conjugates (ADC)". Remote shows "Bioinformatics Intern". |
| Experience for a student | A California Natera Lab Associate asking for a minimum of 1 year came back for the biotechnology student. | `backend/main.py` keeps an early-career listing only when the stated experience is under 1 year, or not stated. `backend/matching.py` treats a 1-3 year range as above entry level. | That Natera Lab Associate is no longer in the California results. California returned 6 other roles. |
| Same-state cities | A New York City search also showed Hauppauge, Pearl River and Ithaca. | `backend/job_sources.py` drops same-state towns when the city itself has listings. `backend/places.py` ignores "Near Mumbai". | New York now shows 3 listings located in New York City. One of them, Anthropic, also lists San Francisco. |
| Empty result text | An empty search only said no close match. | `backend/main.py` and `frontend/src/pages/JobMatches.jsx` say how many listings were read and whether the country has matches. | Toronto says 257 listings were read, none confirmed, and Canada has 7 matches elsewhere. Berlin and Paris say the same kind of thing for Germany and France. |
| Source credit | Cards did not name the source. | `frontend/src/pages/JobMatches.jsx` links the source name. `frontend/src/pages/InfoPage.jsx` credits GeoNames, CC BY 4.0. | Mumbai cards show "Listing from BioTecNika" or "Listing from Parlel". |
| Model fallback | A reply in the wrong shape could be accepted instead of trying the next model. | `backend/main.py` and `backend/model_router.py`. | Not checked with a real key. No key is set. |

### Still not the dream Roleflow

Toronto, Berlin and Paris still return no confirmed biotechnology match for this resume. Several cards still say the source did not publish a description. Advice is still the keyword fallback. Real sign-in, the signed-in profile, and the microphone are still untested. Nothing was pushed.

The file `backend/data/admin1CodesASCII.txt` is GeoNames region-code data, 3803 lines. It is data, not application logic, so it is not split into code screenshots here.

**Mumbai biotechnology jobs before this round**

![Mumbai biotechnology jobs before this round](fix-shots/worldwide/before-jobs-mumbai.png)

**Mumbai biotechnology jobs after this round**

![Mumbai biotechnology jobs after this round](fix-shots/worldwide/after-jobs-mumbai.png)

**Toronto biotechnology jobs before this round**

![Toronto biotechnology jobs before this round](fix-shots/worldwide/before-jobs-toronto.png)

**Toronto biotechnology jobs after this round**

![Toronto biotechnology jobs after this round](fix-shots/worldwide/after-jobs-toronto.png)

**Toronto, Canada biotechnology jobs before this round**

![Toronto, Canada biotechnology jobs before this round](fix-shots/worldwide/before-jobs-toronto-canada.png)

**Toronto, Canada biotechnology jobs after this round**

![Toronto, Canada biotechnology jobs after this round](fix-shots/worldwide/after-jobs-toronto-canada.png)

**London biotechnology jobs before this round**

![London biotechnology jobs before this round](fix-shots/worldwide/before-jobs-london.png)

**London biotechnology jobs after this round**

![London biotechnology jobs after this round](fix-shots/worldwide/after-jobs-london.png)

**Berlin biotechnology jobs before this round**

![Berlin biotechnology jobs before this round](fix-shots/worldwide/before-jobs-berlin.png)

**Berlin biotechnology jobs after this round**

![Berlin biotechnology jobs after this round](fix-shots/worldwide/after-jobs-berlin.png)

**New York biotechnology jobs before this round**

![New York biotechnology jobs before this round](fix-shots/worldwide/before-jobs-new-york.png)

**New York biotechnology jobs after this round**

![New York biotechnology jobs after this round](fix-shots/worldwide/after-jobs-new-york.png)

**Dubai biotechnology jobs before this round**

![Dubai biotechnology jobs before this round](fix-shots/worldwide/before-jobs-dubai.png)

**Dubai biotechnology jobs after this round**

![Dubai biotechnology jobs after this round](fix-shots/worldwide/after-jobs-dubai.png)

**Dashboard before this round**

![Dashboard before this round](fix-shots/worldwide/before-dashboard.png)

**Dashboard after this round**

![Dashboard after this round](fix-shots/worldwide/after-dashboard.png)

### Code changes since the last local commit

**backend__job_sources.py_1.png**

![Code change backend__job_sources.py_1.png](fix-shots/worldwide/code/backend__job_sources.py_1.png)

**backend__job_sources.py_2.png**

![Code change backend__job_sources.py_2.png](fix-shots/worldwide/code/backend__job_sources.py_2.png)

**backend__job_sources.py_3.png**

![Code change backend__job_sources.py_3.png](fix-shots/worldwide/code/backend__job_sources.py_3.png)

**backend__job_sources.py_4.png**

![Code change backend__job_sources.py_4.png](fix-shots/worldwide/code/backend__job_sources.py_4.png)

**backend__job_sources.py_5.png**

![Code change backend__job_sources.py_5.png](fix-shots/worldwide/code/backend__job_sources.py_5.png)

**backend__job_sources.py_6.png**

![Code change backend__job_sources.py_6.png](fix-shots/worldwide/code/backend__job_sources.py_6.png)

**backend__job_sources.py_7.png**

![Code change backend__job_sources.py_7.png](fix-shots/worldwide/code/backend__job_sources.py_7.png)

**backend__job_sources.py_8.png**

![Code change backend__job_sources.py_8.png](fix-shots/worldwide/code/backend__job_sources.py_8.png)

**backend__job_sources.py_9.png**

![Code change backend__job_sources.py_9.png](fix-shots/worldwide/code/backend__job_sources.py_9.png)

**backend__job_sources.py_10.png**

![Code change backend__job_sources.py_10.png](fix-shots/worldwide/code/backend__job_sources.py_10.png)

**backend__job_sources.py_11.png**

![Code change backend__job_sources.py_11.png](fix-shots/worldwide/code/backend__job_sources.py_11.png)

**backend__job_sources.py_12.png**

![Code change backend__job_sources.py_12.png](fix-shots/worldwide/code/backend__job_sources.py_12.png)

**backend__job_sources.py_13.png**

![Code change backend__job_sources.py_13.png](fix-shots/worldwide/code/backend__job_sources.py_13.png)

**backend__job_sources.py_14.png**

![Code change backend__job_sources.py_14.png](fix-shots/worldwide/code/backend__job_sources.py_14.png)

**backend__job_sources.py_15.png**

![Code change backend__job_sources.py_15.png](fix-shots/worldwide/code/backend__job_sources.py_15.png)

**backend__job_sources.py_16.png**

![Code change backend__job_sources.py_16.png](fix-shots/worldwide/code/backend__job_sources.py_16.png)

**backend__job_sources.py_17.png**

![Code change backend__job_sources.py_17.png](fix-shots/worldwide/code/backend__job_sources.py_17.png)

**backend__job_sources.py_18.png**

![Code change backend__job_sources.py_18.png](fix-shots/worldwide/code/backend__job_sources.py_18.png)

**backend__main.py_1.png**

![Code change backend__main.py_1.png](fix-shots/worldwide/code/backend__main.py_1.png)

**backend__main.py_2.png**

![Code change backend__main.py_2.png](fix-shots/worldwide/code/backend__main.py_2.png)

**backend__main.py_3.png**

![Code change backend__main.py_3.png](fix-shots/worldwide/code/backend__main.py_3.png)

**backend__main.py_4.png**

![Code change backend__main.py_4.png](fix-shots/worldwide/code/backend__main.py_4.png)

**backend__main.py_5.png**

![Code change backend__main.py_5.png](fix-shots/worldwide/code/backend__main.py_5.png)

**backend__main.py_6.png**

![Code change backend__main.py_6.png](fix-shots/worldwide/code/backend__main.py_6.png)

**backend__main.py_7.png**

![Code change backend__main.py_7.png](fix-shots/worldwide/code/backend__main.py_7.png)

**backend__main.py_8.png**

![Code change backend__main.py_8.png](fix-shots/worldwide/code/backend__main.py_8.png)

**backend__main.py_9.png**

![Code change backend__main.py_9.png](fix-shots/worldwide/code/backend__main.py_9.png)

**backend__main.py_10.png**

![Code change backend__main.py_10.png](fix-shots/worldwide/code/backend__main.py_10.png)

**backend__main.py_11.png**

![Code change backend__main.py_11.png](fix-shots/worldwide/code/backend__main.py_11.png)

**backend__main.py_12.png**

![Code change backend__main.py_12.png](fix-shots/worldwide/code/backend__main.py_12.png)

**backend__main.py_13.png**

![Code change backend__main.py_13.png](fix-shots/worldwide/code/backend__main.py_13.png)

**backend__main.py_14.png**

![Code change backend__main.py_14.png](fix-shots/worldwide/code/backend__main.py_14.png)

**backend__main.py_15.png**

![Code change backend__main.py_15.png](fix-shots/worldwide/code/backend__main.py_15.png)

**backend__matching.py_1.png**

![Code change backend__matching.py_1.png](fix-shots/worldwide/code/backend__matching.py_1.png)

**backend__matching.py_2.png**

![Code change backend__matching.py_2.png](fix-shots/worldwide/code/backend__matching.py_2.png)

**backend__matching.py_3.png**

![Code change backend__matching.py_3.png](fix-shots/worldwide/code/backend__matching.py_3.png)

**backend__matching.py_4.png**

![Code change backend__matching.py_4.png](fix-shots/worldwide/code/backend__matching.py_4.png)

**backend__matching.py_5.png**

![Code change backend__matching.py_5.png](fix-shots/worldwide/code/backend__matching.py_5.png)

**backend__model_router.py_1.png**

![Code change backend__model_router.py_1.png](fix-shots/worldwide/code/backend__model_router.py_1.png)

**backend__places.py_1.png**

![Code change backend__places.py_1.png](fix-shots/worldwide/code/backend__places.py_1.png)

**backend__places.py_2.png**

![Code change backend__places.py_2.png](fix-shots/worldwide/code/backend__places.py_2.png)

**backend__places.py_3.png**

![Code change backend__places.py_3.png](fix-shots/worldwide/code/backend__places.py_3.png)

**backend__places.py_4.png**

![Code change backend__places.py_4.png](fix-shots/worldwide/code/backend__places.py_4.png)

**backend__places.py_5.png**

![Code change backend__places.py_5.png](fix-shots/worldwide/code/backend__places.py_5.png)

**backend__places.py_6.png**

![Code change backend__places.py_6.png](fix-shots/worldwide/code/backend__places.py_6.png)

**backend__places.py_7.png**

![Code change backend__places.py_7.png](fix-shots/worldwide/code/backend__places.py_7.png)

**backend__places.py_8.png**

![Code change backend__places.py_8.png](fix-shots/worldwide/code/backend__places.py_8.png)

**backend__requirements.txt_1.png**

![Code change backend__requirements.txt_1.png](fix-shots/worldwide/code/backend__requirements.txt_1.png)

**backend__test_matching.py_1.png**

![Code change backend__test_matching.py_1.png](fix-shots/worldwide/code/backend__test_matching.py_1.png)

**backend__test_matching.py_2.png**

![Code change backend__test_matching.py_2.png](fix-shots/worldwide/code/backend__test_matching.py_2.png)

**backend__test_matching.py_3.png**

![Code change backend__test_matching.py_3.png](fix-shots/worldwide/code/backend__test_matching.py_3.png)

**backend__test_matching.py_4.png**

![Code change backend__test_matching.py_4.png](fix-shots/worldwide/code/backend__test_matching.py_4.png)

**frontend__src__index.css_1.png**

![Code change frontend__src__index.css_1.png](fix-shots/worldwide/code/frontend__src__index.css_1.png)

**frontend__src__pages__Dashboard.jsx_1.png**

![Code change frontend__src__pages__Dashboard.jsx_1.png](fix-shots/worldwide/code/frontend__src__pages__Dashboard.jsx_1.png)

**frontend__src__pages__InfoPage.jsx_1.png**

![Code change frontend__src__pages__InfoPage.jsx_1.png](fix-shots/worldwide/code/frontend__src__pages__InfoPage.jsx_1.png)

**frontend__src__pages__JobMatches.jsx_1.png**

![Code change frontend__src__pages__JobMatches.jsx_1.png](fix-shots/worldwide/code/frontend__src__pages__JobMatches.jsx_1.png)

**frontend__src__pages__JobMatches.jsx_2.png**

![Code change frontend__src__pages__JobMatches.jsx_2.png](fix-shots/worldwide/code/frontend__src__pages__JobMatches.jsx_2.png)

**frontend__src__pages__Upload.jsx_1.png**

![Code change frontend__src__pages__Upload.jsx_1.png](fix-shots/worldwide/code/frontend__src__pages__Upload.jsx_1.png)


## AI failover and model-output fixes

27 December 2026, about 5:00 PM IST. Local branch `local-roleflow-fixes`. Not committed and not pushed. Both the Groq key and the OpenRouter key are loaded on the local backend from the environment. Neither key is written to a file.

| Item | What was wrong | What changed | Result checked |
| --- | --- | --- | --- |
| Groq failing, OpenRouter not tried | If the Groq key was valid but every Groq call failed, the first request fell back to local keyword advice. Roleflow tried only 3 models per request, and the 4 Groq models were listed first, so the tries ran out before OpenRouter. | `backend/model_router.py`, folder `backend`. The try order is now Groq, Groq, OpenRouter, OpenRouter, and so on. Up to 6 models are tried per request, within 75 seconds. A Groq key rejected with 401, 402 or 403 skips the other Groq models on that key. | With simulated failures and a simulated healthy OpenRouter, Groq rejected, Groq calls failing, and cut-off Groq replies all reached OpenRouter on the first request. With the real OpenRouter, the same request did reach OpenRouter, but OpenRouter answered 429 because its free daily limit of 50 requests was used up, so the answer was still local. |
| Cut-off model reply | A reply cut off before the JSON ended could not be read. OpenRouter reasoning models sometimes stopped with finish reason "length". | `backend/model_router.py`. A reply with finish reason "length" is treated as failed, and the next free model is tried, including the other provider. Groq gpt-oss models are asked for low reasoning effort. A 200 reply with no choices counts as a failure. | Simulated cut-off replies moved on to the next model and then to the other provider. |
| Empty AI job list | When the model returned `{"jobs": []}`, that was treated as a failed reply. Another model was asked, and if none answered, the rule-ranked cards were shown. | `backend/main.py`, folder `backend`. An empty list, or a list where every pick is scored below 5, is kept as the model's answer. The result is no jobs, source "model", and a note saying how many listings passed the checks and that the AI review kept none. | A stubbed `{"jobs": []}` returned 0 jobs with source "model" after one model call. Live, the commerce resume for Delhi and the biotechnology resume for London returned 0 jobs because gpt-oss-120b returned `{"jobs": []}` for title-only listings. |
| Interview better answer | The suggested answer added actions the candidate never said, such as "identified the issue, and corrected it" and "checking server logs". | `backend/main.py`. A model rewrite is kept only if its content words are in the answer, the question, or the resume. Otherwise the local rewrite is used, which only reuses the candidate's words. | Biotechnology: "I am a biotechnology student. I worked on a PCR lab project. I prepared samples and checked the results twice when one run did not work." Computer science: the suggested answer repeats only what the candidate said. |
| Dream-job invented numbers | The roadmap suggested writing "optimized PCR protocol reducing cycle time by 20%". | `backend/main.py`. The prompt says not to invent numbers. A parenthetical example with a percentage or "20+" figure that is not in the resume or goal is removed. Any other such invented figure becomes "[your actual result]". The model's own current-fit estimate is left as it is. | The saved earlier roadmap text loses the "(e.g., optimized PCR protocol reducing cycle time by 20%)" example. New biotechnology and computer science roadmaps had no invented percentage outside the fit estimate. |
| Autopsy skill advice | Fix steps told the candidate to list job skills the resume does not show, such as ELISA and cell culture. | `backend/main.py`. The prompt says not to state a missing skill as a fact about the person. A fix step that tells them to list, add, or mention a job skill missing from the resume gets: "Add a skill only if you have actually used it; otherwise name it as something you are learning." | The caveat was added on some runs. On the latest run the step "explicitly mention performed gel electrophoresis, cell culture, ELISA" did not get it, so this is only partly fixed. |
| Greeting time | The dashboard said "GOOD MORNING" at about 4:50 PM IST. Browsers in India can send the timezone "Asia/Calcutta", which this server's zone data does not know, so the greeting used the server clock in UTC. | `backend/greeting.py`, folder `backend`. Older timezone names such as Asia/Calcutta are mapped to the current name, Asia/Kolkata. | `/greeting?timezone=Asia/Calcutta` now returns "Good afternoon", hour 16. The dashboard in a browser set to Asia/Calcutta shows "GOOD AFTERNOON". |

### Before and after screenshots of these code changes

Each image names the file, the folder, the change number, and the line numbers. Red is before. Green is after. The comparison is against the files as they were before this round.

- File `failover_backend__model_router_py_1_1.png`, folder `fix-shots/failover`

![failover_backend__model_router_py_1_1.png](fix-shots/failover/failover_backend__model_router_py_1_1.png)

- File `failover_backend__model_router_py_2_1.png`, folder `fix-shots/failover`

![failover_backend__model_router_py_2_1.png](fix-shots/failover/failover_backend__model_router_py_2_1.png)

- File `failover_backend__model_router_py_3_1.png`, folder `fix-shots/failover`

![failover_backend__model_router_py_3_1.png](fix-shots/failover/failover_backend__model_router_py_3_1.png)

- File `failover_backend__model_router_py_3_2.png`, folder `fix-shots/failover`

![failover_backend__model_router_py_3_2.png](fix-shots/failover/failover_backend__model_router_py_3_2.png)

- File `failover_backend__main_py_1_1.png`, folder `fix-shots/failover`

![failover_backend__main_py_1_1.png](fix-shots/failover/failover_backend__main_py_1_1.png)

- File `failover_backend__main_py_1_2.png`, folder `fix-shots/failover`

![failover_backend__main_py_1_2.png](fix-shots/failover/failover_backend__main_py_1_2.png)

- File `failover_backend__main_py_1_3.png`, folder `fix-shots/failover`

![failover_backend__main_py_1_3.png](fix-shots/failover/failover_backend__main_py_1_3.png)

- File `failover_backend__main_py_2_1.png`, folder `fix-shots/failover`

![failover_backend__main_py_2_1.png](fix-shots/failover/failover_backend__main_py_2_1.png)

- File `failover_backend__main_py_3_1.png`, folder `fix-shots/failover`

![failover_backend__main_py_3_1.png](fix-shots/failover/failover_backend__main_py_3_1.png)

- File `failover_backend__main_py_4_1.png`, folder `fix-shots/failover`

![failover_backend__main_py_4_1.png](fix-shots/failover/failover_backend__main_py_4_1.png)

- File `failover_backend__main_py_5_1.png`, folder `fix-shots/failover`

![failover_backend__main_py_5_1.png](fix-shots/failover/failover_backend__main_py_5_1.png)

- File `failover_backend__main_py_6_1.png`, folder `fix-shots/failover`

![failover_backend__main_py_6_1.png](fix-shots/failover/failover_backend__main_py_6_1.png)

- File `failover_backend__main_py_7_1.png`, folder `fix-shots/failover`

![failover_backend__main_py_7_1.png](fix-shots/failover/failover_backend__main_py_7_1.png)

- File `failover_backend__main_py_8_1.png`, folder `fix-shots/failover`

![failover_backend__main_py_8_1.png](fix-shots/failover/failover_backend__main_py_8_1.png)

- File `failover_backend__greeting_py_1_1.png`, folder `fix-shots/failover`

![failover_backend__greeting_py_1_1.png](fix-shots/failover/failover_backend__greeting_py_1_1.png)

### Screen before and after

**Dashboard greeting before this round (about 4:50 PM IST, browser timezone Asia/Calcutta): "GOOD MORNING"**

The before state was seen in the browser run and is recorded here as text. No screenshot of it was saved.

**Dashboard greeting after this round**

![Dashboard greeting after this round](fix-shots/failover/ui-03-dashboard.png)

**Job matches, computer science resume, Toronto, after this round**

![Job matches Toronto after this round](fix-shots/failover/ui-jobs-cs-toronto.png)

**Job matches, biotechnology resume, Mumbai, after this round**

![Job matches Mumbai after this round](fix-shots/failover/ui-jobs-bio-mumbai.png)

**Interview feedback after this round**

![Interview feedback after this round](fix-shots/failover/ui-interview.png)

### Still open after this round

- OpenRouter free models hit the daily limit of 50 free requests (429, "free-models-per-day"). The limit resets at 5:30 AM IST on 28 December 2026. Until then, a request where Groq fails still ends with local advice, even though OpenRouter is now tried.
- When the model returns an empty job list for listings with no description, the search shows no jobs. Delhi commerce and London biotechnology did this.
- The autopsy caveat is not added to every step that suggests naming a missing skill.
- When the interview rewrite is replaced and the resume is not recognised, the suggested answer can start with "About who I am and my background".
- Some biotechnology cards are still BioTecNika pages, such as "Summer Research Fellowship Programme (SRFP) at JNCASR | Applications Open Now".
- Firebase sign-in, signed-in history, and the signed-in profile are not tested. No Firebase credentials are set. Storage is local.
- Nothing was pushed.

## Empty AI job list, rejection caveat, interview lead-in, and dream-job fit round

This round fixes the four issues left open after the AI failover round. All changes are local on branch `local-roleflow-fixes`. Nothing was pushed, committed, or deployed.

| Issue | Before | File and folder | After |
| --- | --- | --- | --- |
| Empty AI job list hid same-field listings | When the model returned `{"jobs": []}`, the search showed no jobs. The commerce resume for Delhi said 4 listings passed the checks and the AI review kept none. The biotechnology resume for London said the same for 2 listings. | `backend/main.py`, folder `backend`, lines 1087-1118 | If the model keeps no jobs, the listings the field rules already judged to be the same field as the resume are shown, with the rule-based score (source "local"). The note says the AI review kept none and that these are the listings the field rules judged to be the same field. Only listings whose field check is "yes" are kept, so wrong-field listings are not brought back. Delhi now shows 4 listings and London shows 2. |
| Rejection caveat missing | The step "explicitly mention performing PCR, gel electrophoresis, cell culture, and ELISA assays" got no caveat, because the caveat needed the word skill, keyword, technique, or tool in the step. | `backend/main.py`, folder `backend`, lines 590-604 | The caveat "Add a skill only if you have actually used it; otherwise name it as something you are learning." is added when the step names a job skill missing from the resume, even without the word skill. It is also added when the step points back to them, such as "lists these specific laboratory techniques". In the browser, both fix steps that suggest naming gel electrophoresis, cell culture, and ELISA now carry the caveat. |
| Interview lead-in | When the model rewrite was replaced and the resume was not recognised, the suggested answer started with "About who I am and my background, here is one example from my work." | `backend/main.py`, folder `backend`, lines 268-275 | No lead-in is added. The suggested answer stays in the person's own words: "I worked on a PCR lab project. I prepared samples and checked the results twice when one run did not work." A recognised resume still gets its own background, such as "I am a biotechnology student." |
| Dream-job fit of 0% | A biotechnology resume with Python and data analysis was rated "0% - The resume shows basic biotechnology knowledge and Python skills but lacks direct bioinformatics experience." for "Bioinformatics scientist". That 0% is wrong, because the dream job is in the same field. | `backend/main.py`, folder `backend`, lines 605-623 and 1009-1017 | A 0% is replaced by the rule-based estimate (45% in that case) when the dream job is in the same field as the resume or names a skill the resume shows. A 0% for a dream job in another field, such as "Airline pilot" for the biotechnology resume, is left as the model's own estimate. |
| Weaker Groq fallback model | When `openai/gpt-oss-120b` returned 429, the next Groq model tried was `allam-2-7b`, because the others were sorted by name. It returned stray markdown (`section.**`), an Arabic word ("الصلة"), and the placeholder text "50% and one sentence about current fit". | `backend/model_router.py`, folder `backend`, lines 113-122 | Groq models are tried in this order: the preferred model, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`, then the rest. The second Groq key is not used. The running backend has only `GROQ_API_KEY` and `OPENROUTER_API_KEY`. |
| Wrong AI-training label | The Stripe "Finance & Strategy Intern" card for the commerce resume in New York said "This listing is contract work reviewing or writing AI training content. It is not a lab job." The listing only says "verifying the accuracy of AI-generated outputs". | `backend/main.py`, folder `backend`, lines 690-698 | "ai-generated" alone no longer marks a listing. It must say "ai-generated content", or one of the other review phrases. The Stripe card no longer has that sentence. Listings that review AI-generated content are still marked. |

### Before and after screenshots of these code changes

**backend/model_router.py, folder backend, change 1**

![model_router.py change 1](fix-shots/empty-fix/code/emptyfix_backend__model_router_py_1_1.png)

**backend/main.py, folder backend, change 1: interview lead-in**

![main.py change 1](fix-shots/empty-fix/code/emptyfix_backend__main_py_1_1.png)

**backend/main.py, folder backend, change 2: rejection caveat and dream-job 0% rule**

![main.py change 2](fix-shots/empty-fix/code/emptyfix_backend__main_py_2_1.png)

**backend/main.py, folder backend, change 3: AI-training label**

![main.py change 3](fix-shots/empty-fix/code/emptyfix_backend__main_py_3_1.png)

**backend/main.py, folder backend, change 4: dream-job fit check**

![main.py change 4](fix-shots/empty-fix/code/emptyfix_backend__main_py_4_1.png)

**backend/main.py, folder backend, change 5: empty AI job list**

![main.py change 5](fix-shots/empty-fix/code/emptyfix_backend__main_py_5_1.png)

### Screen and API before and after

**Commerce resume, Delhi, before: 0 jobs**

![Delhi before](fix-shots/empty-fix/api-commerce-delhi-before.png)

**Commerce resume, Delhi, in the browser before this round: no jobs**

![Delhi browser before](fix-shots/failover/ui-jobs-commerce-delhi.png)

**Commerce resume, Delhi, after: 4 same-field listings**

![Delhi after](fix-shots/empty-fix/api-commerce-delhi-after.png)

**Commerce resume, Delhi, in the browser after this round**

![Delhi browser after](fix-shots/empty-fix/final/ui-jobs-commerce-delhi.png)

**Biotechnology resume, London, before: 0 jobs**

![London before](fix-shots/empty-fix/api-bio-london-before.png)

**Biotechnology resume, London, after: 2 same-field listings**

![London after](fix-shots/empty-fix/api-bio-london-after.png)

**Biotechnology resume, London, in the browser after this round**

![London browser after](fix-shots/empty-fix/final/ui-jobs-bio-london.png)

**Rejection review before: no caveat**

![Rejection before](fix-shots/empty-fix/api-rejection-before.png)

**Rejection review after: caveat added**

![Rejection after](fix-shots/empty-fix/api-rejection-after.png)

**Rejection review in the browser after this round**

![Rejection browser after](fix-shots/empty-fix/final/ui-rejection.png)

**Interview feedback with no resume, before: awkward lead-in**

![Interview before](fix-shots/empty-fix/api-interview-noresume-before.png)

**Interview feedback with no resume, after: the person's own words**

![Interview after](fix-shots/empty-fix/api-interview-noresume-after.png)

**Interview feedback in the browser after this round**

![Interview browser after](fix-shots/empty-fix/final/ui-interview.png)

**Dream-job fit before and after**

![Dream fit](fix-shots/empty-fix/api-dream-fit.png)

**Dream-job 0% rule, checked directly**

![Dream rule](fix-shots/empty-fix/api-dream-fit-rule.png)

**Dream job in the browser after this round**

![Dream browser after](fix-shots/empty-fix/final/ui-dream-bioinformatics.png)

### Retest after this round

- Pages loaded: home, upload, login, about, contact, privacy, terms, profile. No page errors.
- Upload, name, and location were stored for Arjun Mehta (Pune), Jane Doe (Bengaluru), Ananya Sharma (London), Rohit Agarwal (Delhi), and Neha Gupta (Ahmedabad). The dashboard said "GOOD EVENING" at about 5:10 PM IST with browser timezone Asia/Calcutta, which is correct because evening starts at 5 PM.
- Job matches in the browser: Pune computer science 6, Toronto computer science 3, Bengaluru biotechnology 5, Mumbai biotechnology 1, London biotechnology 2, Delhi commerce 4, New York commerce 2, Ahmedabad sales 5.
- Simulated healthy OpenRouter: normal requests use Groq. A rejected Groq key, failing Groq calls, and cut-off Groq replies all reach OpenRouter on the same request and get the model answer.
- Real OpenRouter still returns 429. With Groq calls simulated as failing, the real OpenRouter attempts failed with 429 and the request ended with local advice.
- Firebase sign-in is still untested. No Firebase credentials are set.

### Still open after this round

- OpenRouter free models are still at the daily limit until 5:30 AM IST on 28 December 2026. Until then, if every Groq call fails, the request ends with local advice.
- `openai/gpt-oss-120b` returned 429 during this round, so `openai/gpt-oss-20b` answered many requests.
- One dream-job answer in the browser gave no percentage under "Where you are now". Earlier, one answer copied the placeholder "50% and one sentence about current fit".
- Delhi shows "Associate" and "Associate SAP" at PwC. The rules accepted them because the source describes PwC as audit, tax, and consulting. The "Associate" link points to a Senior Associate posting.
- Some biotechnology cards are still BioTecNika pages, such as "Summer Research Fellowship Programme (SRFP) at JNCASR | Applications Open Now".
- Firebase sign-in, signed-in history, and the signed-in profile are not tested.
- Nothing was pushed.
