# BriefReady — Project Plan & Implementation Status

**Team:** ClariTech · **Hackathon:** Code Pulse  
**Leader & Frontend:** Srishti Tripathi · **Backend:** Siddhant Singh · **AI/LLM:** Aditya Goyal

> _"Know what you can start, and what to ask, before you say yes."_

---

## 1. Round 1 Proposal Alignment

| Proposal Requirement                                                       | Status             | Implementation Location                                                                      |
| -------------------------------------------------------------------------- | ------------------ | -------------------------------------------------------------------------------------------- |
| Single message input (up to 4,000 chars) + bakery sample                   | Implemented        | `client/src/components/RequestInput.jsx`                                                     |
| Client-side masking of emails & phones + privacy warnings                  | Implemented        | `client/src/lib/mask.js`, `client/src/components/MaskPreview.jsx`                            |
| Express API (`POST /api/review`, `POST /api/recompute`, `GET /api/health`) | Implemented        | `server/src/routes/review.js`, `server/src/middleware/`                                      |
| Gemini structured JSON extraction (`responseJsonSchema`)                   | Implemented        | `server/src/ai/geminiClient.js`, `prompt.js`, `schema.js`                                    |
| Groq backup model                                                          | Deferred (Stretch) | Falls back directly to `server/src/core/fallbackExtract.js` (`mode: "partial"`)              |
| Deterministic quote, refusal, negation, hedge, and vagueness checks        | Implemented        | `server/src/core/quoteCheck.js`, `clauses.js`, `refusal.js`, `uncertainty.js`, `classify.js` |
| Hinglish & `"maybe"` / `"nahi chahiye"` handling                           | Implemented        | `server/src/data/wordLists.js`, `server/src/core/refusal.js`                                 |
| 7 fixed website missing fields + conditional `contact_method`              | Implemented        | `server/src/data/fields.js`, `server/src/core/missingFields.js`                              |
| Blocker map & priority-ordered questions (`deadline` → `scope` → `design`) | Implemented        | `server/src/core/blockers.js`, `server/src/core/questions.js`                                |
| `"Done when"` templates from Confirmed deliverables only                   | Implemented        | `server/src/core/doneWhen.js`, `server/src/data/templates.js`                                |
| Side-by-side editable review, quote highlighting & plain-text copy         | Implemented        | `client/src/App.jsx`, `OriginalMessage.jsx`, `BriefPanel.jsx`, `CopyBar.jsx`                 |
| 30-sample evaluation fixture & script                                      | Implemented        | `server/tests/fixtures/sampleRequests.json`, `server/scripts/eval.js`                        |

---

## 2. Success Targets (Round 1 Proposal Section 7)

Measured via `npm run eval` across the 30 English/Hinglish requests in `server/tests/fixtures/sampleRequests.json`:

| Measure                                              | Target            | Automated Unit/Integration Coverage                                                        |
| ---------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------ |
| Confirmed quotes found verbatim in message           | 100% (All)        | Enforced by `quoteCheck.js`; tested in `server/tests/rules.test.js` & `acceptance.test.js` |
| Refused, unsure, or `"maybe"` items marked Confirmed | 0 (None)          | Enforced by `refusal.js` + `uncertainty.js` + `schema.js`; tested in `rules.test.js`       |
| Stated requirements found                            | At least 85%      | Pending live `npm run eval` with `GEMINI_API_KEY`                                          |
| User trials                                          | At least 5 people | Scheduled for Round 3 (4–7 Jan)                                                            |

---

## 3. Repository Organization

```text
.
├── .editorconfig                  # Shared UTF-8, LF, 2-space indentation rules
├── .prettierrc.json               # Code formatting rules across client, server, and docs
├── .prettierignore                # Excludes lockfiles, build outputs, and .env files
├── .gitignore                     # Protects .env files, node_modules, and dist artifacts
├── package.json                   # Root workspace scripts (install:all, dev, test, build, eval)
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

## 4. Open Items & Known Gaps

1. **Live Gemini evaluation:** Configure `GEMINI_API_KEY` in `server/.env`, confirm `GEMINI_MODEL`, and run `npm run eval`.
2. **Blocker link preservation on Brief edits:** In `client/src/App.jsx`, Brief edits currently pass `links = null` to `/api/recompute`, resetting custom links created in the Blocker Map tab.
3. **Manual point field inference:** `handleAddPoint` in `client/src/App.jsx` maps manual `responsibility`/`deliverable` entries to `other`/`feature` rather than specific fields (`text_writer`, `photos`, `pages`).
4. **Deployment & screenshots:** Commit repository to GitHub, deploy `server/` on Render and `client/` on Vercel, update `ALLOWED_ORIGIN`, and add screenshots under `docs/screenshots/`.
5. **Stretch goal:** Add optional Groq backup model if time permits in Round 3.
