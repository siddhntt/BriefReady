# BriefReady — Project Plan & Implementation Status

**Team:** ClariTech · **Hackathon:** Code Pulse  
**Leader & Frontend:** Srishti Tripathi · **Backend:** Siddhant Singh · **AI/LLM:** Aditya Goyal

> _"Know what you can start, and what to ask, before you say yes."_

---

## 1. Round 1 Proposal Alignment

| Proposal Requirement                                                       | Status      | Implementation Location                                                                        |
| -------------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------- |
| Single message input (up to 4,000 chars) + bakery sample                   | Implemented | `client/src/components/RequestInput.jsx`                                                       |
| Client-side masking of emails & phones + privacy warnings                  | Implemented | `client/src/lib/mask.js`, `client/src/components/MaskPreview.jsx`                              |
| Express API (`POST /api/review`, `POST /api/recompute`, `GET /api/health`) | Implemented | `server/src/routes/review.js`, `server/src/middleware/`                                        |
| Gemini structured JSON extraction (`responseJsonSchema`)                   | Implemented | `server/src/ai/geminiClient.js`, `prompt.js`, `schema.js`                                      |
| Groq backup model                                                          | Implemented | `server/src/ai/groqClient.js`, `aiClient.js` (falls back to `fallbackExtract.js` if both fail) |
| Deterministic quote, refusal, negation, hedge, and vagueness checks        | Implemented | `server/src/core/quoteCheck.js`, `clauses.js`, `refusal.js`, `uncertainty.js`, `classify.js`   |
| Hinglish & `"maybe"` / `"nahi chahiye"` handling                           | Implemented | `server/src/data/wordLists.js`, `server/src/core/refusal.js`                                   |
| 7 fixed website missing fields + conditional `contact_method`              | Implemented | `server/src/data/fields.js`, `server/src/core/missingFields.js`                                |
| Blocker map & priority-ordered questions (`deadline` → `scope` → `design`) | Implemented | `server/src/core/blockers.js`, `server/src/core/questions.js`                                  |
| `"Done when"` templates from Confirmed deliverables only                   | Implemented | `server/src/core/doneWhen.js`, `server/src/data/templates.js`                                  |
| Side-by-side editable review, quote highlighting & plain-text copy         | Implemented | `client/src/App.jsx`, `BriefPanel.jsx`, `QuestionList.jsx`, `BlockerMap.jsx`, `CopyBar.jsx`    |
| 30-sample evaluation fixture & script                                      | Implemented | `server/tests/fixtures/sampleRequests.json`, `server/scripts/eval.js`                          |

---

## 2. Success Targets (Round 1 Proposal Section 7)

Measured via `npm run eval` across the 30 English/Hinglish requests in `server/tests/fixtures/sampleRequests.json`:

| Measure                                              | Target            | Automated Unit/Integration Coverage                                                        |
| ---------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------ |
| Confirmed quotes found verbatim in message           | 100% (All)        | **92/92 (100.0%)** in live `npm run eval`; enforced by `quoteCheck.js`                     |
| Refused, unsure, or `"maybe"` items marked Confirmed | 0 (None)          | **0/48** in live `npm run eval`; enforced by `refusal.js` + `uncertainty.js` + `schema.js` |
| Stated requirements found                            | At least 85%      | **116/118 (98.3%)** in live `npm run eval` (0 partial fallbacks with Groq backup active)   |
| User trials                                          | At least 5 people | Scheduled for Round 3 (4–7 Jan)                                                            |

---

## 3. Repository Organization

```text
.
├── .editorconfig                  # Shared UTF-8, LF, 2-space indentation rules
├── .prettierrc.json               # Code formatting rules across client, server, and docs
├── .prettierignore                # Excludes lockfiles, build outputs, and .env files
├── .gitignore                     # Protects .env files, node_modules, and dist artifacts
├── package.json                   # Root workspace scripts (install:all, dev, test, build, eval, format)
├── render.yaml                    # Render Blueprint for server/
├── README.md                      # Setup, env vars, deployment, privacy, and team info
├── docs/
│   ├── ARCHITECTURE.md            # Data flow, deterministic rule specs, and file guide
│   ├── PROJECT_PLAN.md            # Proposal-to-codebase mapping, targets, and roadmap
│   └── TEST_CASES.md              # Automated and manual edge-case test matrix
├── client/                        # React + Vite frontend (deployed independently to Vercel)
└── server/                        # Node.js + Express API (deployed independently to Render)
```

> **Note on `mask.js`:** `client/src/lib/mask.js` and `server/src/core/mask.js` intentionally keep matching copies rather than importing from a shared root folder so that Vercel (`Root Directory: client`) and Render (`Root Directory: server`) can build independently.

---

## 4. Completed Fixes & Remaining Open Items

- **Done:** Deployed backend to Render (`https://briefready-api-w5fp.onrender.com`) and frontend to Vercel (`https://brief-ready-mu-gray.vercel.app`) with CORS (`ALLOWED_ORIGIN`) and live `/api/health` + `/api/review` verified end-to-end.
- **Done:** Polished landing hero (`Turn a messy client message into a clear brief.`), `BriefReady workspace` shell, sticky translucent header with circular light/dark toggle, and flat editorial 4-tab workbench (`Geist` & `Geist Mono`, warm-stone/obsidian palette).
- **Done:** Live evaluation (`gemini-3.5-flash-lite` + `openai/gpt-oss-120b` backup) passed all automated Round 1 targets (`100.0%` verbatim confirmed quotes, `0/48` forbidden confirmations, `98.3%` requirement recall, `0` partial fallbacks across 30 samples).
- **Done:** Custom Blocker Map links are preserved across Brief edits, and manual/restored points infer specific fields (`text_writer`, `photos`, `pages`, `business`, `design_style`, `contact_method`) via `client/src/hooks/useBriefReview.js` and `client/src/lib/pointHelpers.js`.
- **Done:** Groq backup client implemented (`server/src/ai/groqClient.js` + `aiClient.js` + `aiHelpers.js`) and tested when Gemini fails or hits rate limits.
- **Done:** Built spacious 4-tab workbench (`1. Brief`, `2. Questions`, `3. Blocker map`, `4. Checklist`) with sample presets, persistent verdict & Copy bar, light/dark theme (`useTheme.js`), and hardened cross-clause/negation checks (`classify.js`, `refusal.js`).
- **Remaining:**
  1. **Round 2 submission (closes Thu 1 Jan, 10:00 AM IST):** Export updated project PDF listing completed features, implementation details, changes from Round 1 (e.g., Groq backup and 4-tab workbench), and 3 major Round 3 improvements.
  2. **Round 3 user trials (4–7 Jan):** Test with at least 5 users and record results and known limits.
