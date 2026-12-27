# Roleflow goal document

27 December 2026. This is a plan only. The local fixes stay as they are. Nothing in the product was changed for this document, and nothing was pushed.

The frontend design stays. The work below is backend work, except where a result has to be shown or a preference has to be typed. Those exceptions are named, and they should be small text or field changes, not a redesign.

## What the non-technical review actually hit

The reviewer was a biotechnology student using the fixed local app. The pages worked end to end. The advice did not feel trustworthy.

The local backend has no `GROQ_API_KEY`, so every AI feature used the keyword fallback. That is the main root cause behind the weak advice. It is not a design problem.

| What she saw | Root cause in the code |
| --- | --- |
| “Good morning there” felt like the site did not know her. | Two separate things. The greeting uses the clock of the browser that opened the page, `new Date().getHours()` in `Dashboard.jsx`. “there” is used when the person is not signed in, because the name comes from the Firebase display name or email, and upload does not ask for a name. |
| Word and character counts do not say if the resume is good. | The dashboard stats are counts of the extracted text. Nothing scores the resume. |
| Job matches were mostly in Germany. One title was in German. “(m/f/d)” was unclear. | `fetch_jobs()` loads pages 1 and 2 of the Arbeitnow job-board API, then keeps the first 40 jobs. Arbeitnow is a German and European board. There is no location filter, and the job request only accepts `resume_text`. |
| The card description mostly repeated the job title. | The local matcher sets the description to the title plus the company name. It does not use the listing text. |
| “Why this fits” said the shared words were “data” and “student”. “Skills to develop” listed “intern”, “machine”, “learning” and “months”. | The local matcher explains a fit by listing overlapping words, and it treats leftover title and tag words as missing skills. It does not separate skills from ordinary words. |
| Interview feedback said “Local review of length, relevance and whether the answer includes an example.” The suggested answer repeated the question. | That sentence is hardcoded in `local_interview`. The suggested answer is a template: repeat the question, then ask for an example. |
| Rejection check said the resume was missing “hiring”, “know”, “lab” and “assistant”, although it already had PCR and data analysis. | `local_autopsy` marks job-description words as missing when the same word is absent from the resume. The stop-word list does not drop “hiring”, “know”, “lab” or “assistant”. It does not understand that PCR and data analysis can satisfy the job. |
| Dream job “Research associate in a biotech company” said 10% fit and “Study the basics of research, associate, biotech, company.” | `local_roadmap` computes fit as keyword overlap between the dream-job phrase and the resume, with a floor of 10%. The study step inserts the unmatched words from that phrase. |

So the review is mostly one backend fact: with no working model, the fallback compares words. A real model can fix the advice only if it is actually called, returns usable JSON, and is given the resume, the job text, and the location.

## Goal 1. Greeting by the visitor’s local time

Requirement: a visitor in Germany in the morning should see a morning greeting. A visitor in India in the evening should see an evening greeting.

Plan:

- The backend reads the visitor’s IP, looks up the timezone for that IP, and returns the local hour and a greeting: morning before 12, afternoon before 17, otherwise evening.
- The dashboard shows that greeting. This is a text change, not a design change.

Limits to accept before building it:

- An IP is approximate. A VPN, a mobile network, or a hosting proxy can place the person in the wrong country. Behind Render or Vercel, the backend must read the forwarded client IP, not the proxy’s IP.
- The browser already knows its own timezone, and that is usually more accurate for “what time is it for this person”. The requirement asks for IP. Use IP as requested, and if the lookup fails, fall back to the browser timezone, then to the current behavior.
- This does not fix “there”. “there” is a missing name. The location idea below asks the person for their name, which can replace “there”. Showing that name is again a small text change.

## Goal 2. Use whichever free model is available

Requirement: do not depend on one Groq key and one model. Use free models available on Groq and OpenRouter, and switch quickly when one cannot answer.

Plan:

- Keep the keys on the server. Do not ask the user for a key, and do not put keys in the browser.
- Keep a current list of models that are actually free, meaning input and output are priced at zero. Refresh that list in the background, not during the user’s click.
- Track which models recently failed, hit a rate limit, or returned bad JSON. Skip those for a short time.
- On a request, call one healthy free model. If it fails or is slow, move to the next healthy one. Do not walk through every model one after another.
- Accept a reply only if it matches the JSON the feature already returns. Otherwise try the next model.
- If every free model fails, use the local review, and do not show internal sentences such as “Local review of length...”.

What this will not do:

- A second key in the same Groq organization shares that organization’s limit. Extra OpenRouter keys on the same account do not raise OpenRouter’s free limit.
- OpenRouter’s free models share one account cap. Its documentation says 20 requests a minute, and 50 requests a day until the account has bought at least 10 credits. Switching from one free OpenRouter model to another does not create a new daily allowance.
- Different Groq models can have separate limits, so another Groq model can help when the limit is per model.
- “Every open-source model” is the wrong target. Some listed models are not free, some are slow, and some will not return the JSON Roleflow needs. Use the free ones that can.
- A model reply plus a fallback cannot be promised in a millisecond. Generation usually takes longer than that. The useful speed goal is that the person does not sit through a chain of failed attempts. Give each attempt a short timeout, keep the healthy list ready, and return the first valid answer.
- Gemini Flash is not an open-source model, and it was not on the free OpenRouter list checked for this plan. Nemotron free variants were on that list. The list changes, so the backend should discover free models instead of hardcoding those names forever.

## Goal 3. Jobs for the place the person wants, using the resume

Requirement: stop showing Germany listings to someone looking in Mumbai. Use the resume and a preferred job location. Search that location, then match listings to the resume and the posting.

Plan:

- Ask for the person’s name and preferred job location. The preferred location is what they want, which is not always where their IP is. Someone in India may want a remote role, or a role in another city.
- Send that location with the resume to job matching.
- Collect listings for that location from sources that allow automated access, such as a public jobs API or a feed. Then rank those listings against the resume and the posting requirements.
- Write the card description from the listing, not from the title and company alone.
- Explain the fit in skills and experience, not in shared words such as “data” and “student”.
- If a title is not in English, or a label such as “(m/f/d)” appears, keep the real listing, but do not present unexplained German text as the match itself. Prefer listings in the requested location first.

On scrapers:

- The Germany problem is not that the current code lacks a scraper engine. It calls Arbeitnow, and that source is mostly German and European, with no location preference.
- Searching GitHub for strong open-source scraping libraries is reasonable as a later step. A library can fetch and parse pages. It does not decide which job sites may be scraped, and it does not make a blocked site return listings.
- Many job sites forbid scraping in their terms, block automated visits, or require a login. Do not build the product on scraping those sites. Prefer sources whose terms allow access. If a scraper is used, limit it to allowed pages, respect the site’s rules, and cache results so the same search is not repeated.
- Focusing on one city does reduce how much has to be fetched. It does not make scraping instant, and it does not make a disallowed site usable.
- Scraping several sites during the click will usually take seconds, not milliseconds. Cache recent listings by location, and match against that cache when it is fresh.

Frontend exception:

- Name and preferred location have to be entered somewhere. That is a small field, not a redesign. Without it, the backend can guess a country from the IP, but it cannot know the job location the person wants.

## Order of work

1. Make the AI features call a real free model, with fallback across healthy free Groq and OpenRouter models, and keep the keyword review only as the last resort. This is what fixes the word-matching advice.
2. Add preferred location, and stop using the unfiltered Arbeitnow list as the only job source. Match within that location.
3. Return a greeting for the visitor’s local time, and use the entered name instead of “there”.
4. Replace word-count stats only if a resume-quality result is added. That display would be a small frontend text change.

## Done means

- A signed-out visitor is not greeted as “there” once a name is available, and the greeting matches the visitor’s local time of day.
- Interview, rejection, and dream-job answers talk about the person’s background. They do not list filler words as missing skills, and they do not describe the review method.
- Job matches follow the preferred location. A Mumbai preference does not return a page of Germany roles.
- Each job card has a real description, a fit reason based on the resume, and skills that are actually skills.
- If one free model is limited, another healthy free model answers, without the person watching a long chain of failures.
- The frontend design stays as it is.
- Nothing is pushed without permission.

## Not decided yet

- Which job sources are allowed to be used for India, and for other locations.
- Whether the greeting must use IP even when the browser timezone disagrees.
- Whether a name and preferred location are collected on upload, or later, before job matching.

## Decisions agreed on 27 December 2026

- The review findings and the root causes above are agreed.
- The greeting uses the visitor’s IP timezone, and falls back to the browser timezone if the IP lookup fails. This is only for the greeting.
- The free-model plan is agreed: keep a ready list of healthy free models on Groq and OpenRouter, try one, and switch quickly if it fails. Do not depend on one key or one model. Do not promise a millisecond model response.
- Preferred location means the job location the person wants, not where they are sitting. Someone in Ahmedabad can ask for jobs in California. The site should search California listings. It should not use California time for that person unless they are actually in California.
- Job search should not be limited to one board or one sector. The target is listings for the preferred location across sectors: banking, commerce, investment, pharmacy, medicine, nursing, biotechnology, startups, management, engineering, science, and other fields.
- Coverage has to stay legal. “Any website” means any source that allows this use, not bypassing a site that forbids automated access.

## Best version of Roleflow

The best version keeps the current design and makes the advice and the jobs trustworthy.

1. The person can give a name, a resume, and a preferred job location. The location can be a city, a country, or remote, and it does not have to be where they live.
2. The greeting follows the visitor’s own local time, from IP timezone, then browser timezone.
3. AI features use a healthy free model from Groq or OpenRouter, switch if that model fails, and use the keyword review only if every free model fails. The reply is about the person’s background, not shared words.
4. Job search reads the resume as a profile: field, skills, education, and level. It looks for openings in the preferred location across sectors, from sources that allow automated access.
5. Results are normalized into one list: title, company, location, sector, description, and apply link. Duplicates are removed. Listings outside the preferred location are dropped, unless the person asked for remote.
6. Ranking compares the resume with the posting requirements. The card explains the fit in skills and experience, and names skills worth developing.
7. Recent results for a location are cached, so the same search is not fetched again immediately.
8. If a source is blocked or does not allow automated collection, it is skipped. The site still returns what the allowed sources found, and it does not pretend to have searched every site on the web.

This is the end goal. It is not built yet.
