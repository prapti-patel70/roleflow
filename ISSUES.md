# Roleflow issues

Saved 27 December 2026, about 5:36 PM IST.
Source: local human-style end-to-end review of local `main` at `80bbd0f`.
Reviewer persona: Rohit Agarwal, commerce graduate, preferred location Delhi. Second pass: Divya Thomas, nursing, Chennai.
Nothing in this file is a fix. Nothing was pushed.

| # | Area | Issue | What was seen | Status |
|---|---|---|---|---|
| 1 | Dashboard | Resume skills are incomplete | Skills shown as only "excel, accounting, sales". The commerce resume also names Tally, GST and TDS. | Open |
| 2 | Dashboard | "What is thin" is vague | The card said "Results are mentioned". | Open |
| 3 | Job matches | Delhi results are the wrong field | 4 jobs, none accounting: DBS Assistant Officer Personal Banker, PwC Associate, PwC Associate SAP, DBS Officer Personal Banker. All scored 5/10. | Open |
| 4 | Job matches | Listings have no description | Cards said "The source did not publish a description." | Open |
| 5 | Job matches | Fallback note is confusing | "The AI review kept none of the 4 shortlisted listings as a close match, so these are the listings the field rules judged to be the same field as your resume." | Open |
| 6 | Job matches | Card title and link address can differ | Reviewer said one card titled "Associate" had an address containing "Senior-Associate", and another address did not match its card title. Opened pages were reported to match the card titles. | Open |
| 7 | Job matches | Listings may be old | Reviewer said the sources were marked "Posted 30+ Days Ago". | Open |
| 8 | Job matches | Pune was better than Delhi, but still fallback | Pune found 6 matches. Reviewer said 4 were accounting roles. Page said the AI review kept none of the 15 shortlisted listings. | Open |
| 9 | Interview | Suggested better answer repeats the user | Score was 7/10. The suggested better answer repeated the typed answer. Voice answers were not tested. | Open |
| 10 | Rejection autopsy | Invented missing skills | Pasted rejection was only "Thank you for applying. We decided to move forward with other candidates." Reviewer said the analysis blamed missing GAAP, SAP, QuickBooks and audit experience. The text was entered in the job-description box, because there is no separate rejection-email box. | Open |
| 11 | Dream job | Wrong city and invented experience | Accountant showed 60%. Reviewer said the plan placed the role in Jaipur and suggested highlighting completed audit tasks. The resume itself lists Jaipur, Rajasthan, while the preferred job location was Delhi. | Open |
| 12 | Job matches | Nursing search stayed on scanning | Chennai search for the nursing resume was still "SCANNING ROLES…" after about 2 minutes. The backend log later recorded a job-match request as HTTP 200. | Open |
| 13 | Nursing dashboard | Summary area looked empty | The nursing dashboard screenshot showed the greeting and resume, but the summary cards were not visible. | Open |
| 14 | Login and profile | Sign-in not tested | Profile said login is required. Google and email login were not tried. Firebase sign-in remains untested. | Open |
| 15 | Live site | Browser calls from the Vercel site are blocked by the live backend | Preflight from `https://roleflow-kappa.vercel.app` to `https://roleflow.onrender.com` returned HTTP 400, "Disallowed CORS origin". Local code already allows that Vercel origin, but that backend change is not deployed. | Open |

## Worked in that review

- Home page made the next step clear.
- Upload accepted the resume, name, and preferred location.
- Dashboard greeting was "GOOD EVENING", which matches about 5:30 PM IST. The browser requested `/greeting?timezone=Asia%2FCalcutta`.

## Not tested

- Sign-in and the signed-in profile
- Voice interview answers
- Remote as a preferred location
