# Hand-off — state as of 9 Dec 2026

`main` is live on Netlify and includes everything below (last deployed 9 Dec 2026). Pushing `main` starts a
Netlify build; use `[skip netlify]` in the commit message for pushes that should not deploy.

## A. Untimed practice tests (deployed 9 Dec 2026)
`Test.untimed: true` (also in the test JSON schema) means no clock: the attempt gets a deadline 10 years
out, so it is never auto-submitted, and the exam bar / pause screen / submit dialog / test page / dashboard
show "No time limit". Code: `server/routes/attempts.js` (UNTIMED_MS), `web/src/pages/Exam.jsx`,
`TestIntro.jsx`, `Dashboard.jsx`, `server/lib/coachContext.js`.

Five published BITSAT tests use it: "BITSAT Practice: <Subject> Mistakes & Unattempted" (Physics 81,
Chemistry 101, Mathematics 201, English 31, LR 41 questions). Each holds every question the main student
answered wrong or skipped in Mock 1, Mock 2 and FT3–FT9 (one section, so the result shows only after the
whole test is submitted), +3 / −1 / 0, grouped by topic; each explanation ends with a **Source:** line
(paper, question number, what was answered). Test ids are in `analysis/practice-tests/import-ids.txt`.
To refresh them after new papers: extract → build-practice-tests → `import-test.js <file> --replace <id>`.

## B. Revision PDFs for the main student (offline, in `analysis/out/`, gitignored)
- `BITSAT-Question-Review/<Subject>-Mistakes.pdf` and `-Unattempted.pdf` (Physics, Chemistry, Maths,
  English, LR): questions with options first, then answer key and explanations; grouped by topic.
  Built by `tools/question-review/` (see below). Covers Mock 1, Mock 2, FT3–FT9.
- `<Subject>-Formula-Sheet.pdf` (Physics, Chemistry, Maths): only the formulas/facts behind those missed
  questions, every symbol explained. Built by `tools/formula-sheet/`. Covers the same 9 papers.
  (`PCM-Formula-Sheet.pdf` is an older combined version and was not updated.)

Pipeline (all scripts take paths relative to the repo; data lives in gitignored `analysis/`):
1. `node --env-file=.env tools/question-review/extract.mjs <student email>` → `analysis/question-review/data/`
   (latest submitted attempt per BITSAT paper; in-progress attempts are ignored).
2. `node tools/question-review/build-doc.mjs analysis/question-review/data/<subject>-<kind>.json <out.pdf>`
   — needs Google Chrome + `pdfinfo`. Applies `tools/question-review/fixes.mjs` (paper corrections found by
   review agents; the DB papers are NOT corrected — apply them with `import-test.js --replace` if wanted).
3. Formula sheets: `node tools/formula-sheet/prep.mjs` writes `analysis/formula-sheet/<subject>-new.md`
   (missed questions not yet covered); add entries to `analysis/formula-sheet/<subject>.sym.json` following
   `tools/formula-sheet/SPEC.md` (one subagent per subject worked well); first copy the current
   `.sym.json` files to `analysis/formula-sheet/base/` so `check.mjs` can diff against them; then
   `node tools/formula-sheet/check.mjs <subject>` and
   `node tools/formula-sheet/build-subject.mjs $PWD <subject> out.html`, print with headless Chrome
   (`--headless=new --no-pdf-header-footer --virtual-time-budget=10000 --print-to-pdf=...`).
4. `node tools/question-review/build-practice-tests.mjs` → `analysis/practice-tests/practice-*.json`.

## C. Attempt maintenance done by hand
- FT7 for the main student was re-opened on request (paused, +40 min, answers kept; Physics/Chemistry/Maths
  stayed locked) and has since been resubmitted. Backup of the original attempt:
  `analysis/out/ft7-attempt-backup-2026-12-07.json`.
- The same student has an older in-progress FT5 attempt (35 answers) alongside the submitted one.

## 0. Section submit (deployed)
During a test, "Submit <section>" locks that section's answers and shows its score at once, with each
question marked right/wrong (correct options and explanations stay hidden until the test is submitted).
Submitting the last section submits the test. Server: `POST /api/attempts/:id/sections/:section/submit`,
`Attempt.sectionsSubmitted`, autosave ignores locked sections. UI in `web/src/pages/Exam.jsx`.
The review page deliberately shows nothing about when sections were submitted.

## 1. AI coach (deployed; needs ANTHROPIC_API_KEY in Netlify to switch on)
Three features using the Claude API (`claude-opus-5-5`):
- **Regenerate coach report** — button on Insights. Claude reads all of the student's papers plus the
  previous report and writes a report in the existing coach-report format.
- **Paper insights** — "Analyse this paper" on each result's review page.
- **Ask the coach** — Q&A chat on Insights (all papers) and on each review page (that paper); threads are
  saved, "New conversation" clears one.

Code: `server/lib/coachAI.js` (prompts, structured output, chat), `server/lib/coachContext.js` (compact
plain-text view of a student's results, ~16K tokens for 5 papers), `server/lib/aiJobs.js` (signed job
dispatch), `netlify/functions/coach-background.js`, routes in `server/routes/insights.js`, UI in
`web/src/components/AICoach.jsx` (+ Insights.jsx, Review.jsx, CoachReport.jsx, styles.css), model
`server/models/CoachChat.js`, new fields on `AnalysisReport` (scope/attempt/source/status/error/model/usage).

How it works:
- Reports take ~70 s, longer than Netlify's 60 s sync limit, so the API creates a `pending` report and
  POSTs a signed job id (HMAC with `JWT_SECRET`) to the background function; the page polls
  `GET /api/insights/reports/:id`. Locally (no `NETLIFY` env) the job runs in-process. Pending jobs older
  than 16 min are marked failed.
- Chat is a normal request (answers in 10–25 s); the student data is prompt-cached across turns.
- Server-side refusal fallback is on (`fallbacks: "default"`). Reports use effort `high`, chat `medium`.
- Daily limits per student: 6 reports, 60 questions (env `AI_DAILY_REPORTS`, `AI_DAILY_MESSAGES`).
- No `ANTHROPIC_API_KEY` → every AI control is hidden; offline reports still show.
- Cost seen in testing: ~30K input / ~7K output tokens per report (≈ $0.25); a few cents per question.

Tested locally against the live Atlas DB: overall report, FT4 paper report, both chats (API and UI),
KaTeX rendering, background-function signature check, esbuild bundling of both functions.
**Not tested:** the Netlify dispatch to the background function (only runs on Netlify).

To switch it on in production:
1. Netlify → Site configuration → Environment variables: add `ANTHROPIC_API_KEY` (then trigger a deploy
   or wait for the next one, since functions read env vars at deploy time).
2. Click "Regenerate coach report" on Insights and confirm it finishes (check the `coach-background`
   function logs if it does not).

## 2. Content in the database (Atlas, db `mockmitra`)
- BITSAT category: Mock Test 1, Mock Test 2, FT3–FT10 (all 130 Q, published, answer keys cross-checked by a
  blind solve). Listed newest-first by `createdAt`; FT4–FT10 timestamps were set so the list reads
  FT10 → FT4 → FT3 → Mock 2 → Mock 1. Known paper flaws are noted in each question's explanation.
- MHT-CET papers (2020–2025) are also imported.
- The main student account has offline coach reports plus AI-generated ones from testing.

## 3. Not in git (copy privately if needed)
- `.env` (Atlas URI, JWT secret, Anthropic key) and `atlas-credentials.env`.
- `samples/bitsat-*-full.json`, `samples/pdfs/` — full paper JSON/PDFs (copyrighted; kept out of the public
  repo). Only needed to re-import; the tests are already in Atlas.
- `analysis/` — student performance exports, offline coach reports, the revision PDFs and their data
  (sections A–B), and `analysis/claude-session/` (raw Claude Code transcripts and memory of the earlier
  sessions; they contain student data, so never commit them).
- `android/` — a Capacitor Android wrapper, untracked. Its bundled JS still points at the old Netlify URL
  (`precious-croquembouche-9a8bb5.netlify.app`, now 404); `web/src/api.js` has no API-base setting yet, so
  the app needs that added and a rebuild.

## 4. Open items / ideas
- Add `ANTHROPIC_API_KEY` in Netlify so the AI coach appears (section 1).
- Android app: add an API base URL setting and rebuild (section 3).
- Optional: load the 74-question maths weak-topic bank into the app as a practice test.
- Optional: apply the corrections in `tools/question-review/fixes.mjs` to the live papers.
- After the student takes FT10 (or more papers): re-run section B and refresh the practice tests (A).
- Optional: sort tests by paper number instead of newest-first.
