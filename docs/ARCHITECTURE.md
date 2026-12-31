# BriefReady Architecture (Round 2)

## Data Flow

1. **Browser input & masking (`client/`)**: The user pastes a single client message (up to 4000 characters). `client/src/lib/mask.js` replaces emails (`[EMAIL_1]`) and phone numbers (`[PHONE_1]`) locally while leaving prices, years, dates, emoji, and Devanagari untouched. The unmasked message stays strictly in React memory and is never persisted to storage or sent to the server.
2. **Review request (`POST /api/review`)**: After reviewing the masking preview and privacy warnings, the user submits only `{ maskedText }`.
3. **Server validation & safety net (`server/`)**: Express applies CORS (`ALLOWED_ORIGIN`), JSON size limits, per-IP rate limiting (with `trust proxy` enabled for Render), input validation, and re-runs `maskSensitive()` as a safety net.
4. **Structured extraction (`server/src/ai/`)**: When `GEMINI_API_KEY` is configured, `geminiClient.js` calls `@google/genai` (`GEMINI_MODEL`, default `gemini-3.5-flash-lite`) with `responseMimeType: "application/json"`, `responseJsonSchema`, and a 20-second timeout. It retries once only on malformed JSON. If Gemini fails, times out, hits rate limits, or has no key, `aiClient.js` falls back to `groqClient.js` when `GROQ_API_KEY` is configured (`GROQ_MODEL`, default `openai/gpt-oss-120b`, `json_object` mode with one JSON retry). The prompt explicitly marks the client message as untrusted data and forbids returning labels. `schema.js` validates the JSON and strips any unexpected properties (such as `label`).
5. **Deterministic rules (`server/src/core/`)**: If both Gemini and Groq are unavailable, fail, time out, hit rate limits, or fail JSON validation twice, `fallbackExtract.js` extracts keyword-based candidates (`source: "keyword"`, `mode: "partial"`). Every candidate (AI or fallback) passes through the exact same pure rules pipeline.
6. **Landing & 4-tab side-by-side review (`client/`)**: Opens with a centered hero + unified `BriefReady workspace` input card (`Client message`, sample presets, privacy masking preview). After submitting, displays a persistent `CopyBar` verdict and 4 underline tabs beside the sticky `Original message`: **`1. Brief`** (Confirmed, Unclear, Missing, collapsible Excluded, Done-when lines, inline Add point), **`2. Questions`** (priority-ordered questions + add question), **`3. Blocker map`** (ready-now tasks & editable blocker links), and **`4. Checklist`** (tickable ready vs waiting tasks). User edits call `POST /api/recompute` without calling the AI and without overwriting manual edits or custom blocker links.
7. **Export (`client/src/lib/exportText.js`)**: Copy buttons restore `[EMAIL_N]` and `[PHONE_N]` placeholders back to the real values strictly inside the browser and preserve `"To be confirmed"` phrasing.

## Core Rules in Plain English

1. **Quote check (`quoteCheck.js`)**: Normalises case, spaces, line breaks, and curly quotes. Every point must have a non-empty quote appearing verbatim as whole words in the message. If a point's text names a specific page or feature (for example "online payment" or "blog") that its quote does not support, the point is removed.
2. **Clauses (`clauses.js`)**: Splits sentences on `. ! ? ; newline` (skipping decimals, emails, and common abbreviations) and splits clauses on `,`, `but`, `lekin`, and `par`. A hedge-only clause (`"Online ordering, maybe later"`) attaches to the clause before it. Leading inclusion conditions (`"If budget allows, add a blog"`) attach forward. Repeated quotes are evaluated at every occurrence; any doubt or refusal prevents `Confirmed`.
3. **Refusals (`refusal.js`)**: Only clear refusals (`"no online payment needed"`, `"don't need a blog"`, `"without login"`, `"blog nahi chahiye"`, `"payment ki zaroorat nahi"`, `"gallery mat banana"`) move to **Excluded**. Non-refusal negations (`"not only"`, `"don't forget"`, `"no rush"`, `"why not"`) stay **Unclear** with `needsReview: true`. `"no later than Friday"` is treated as a firm deadline, not a refusal or hedge. In list refusals (`"no blog, gallery or shop"`), later items are marked **Unclear** with `needsReview: true`.
4. **Uncertainty (`uncertainty.js`)**: Marks a clause **Unclear** if it is a question, contains English/Hinglish hedge words (`maybe`, `perhaps`, `might`, `not sure`, `later` except `"no later than"`, `shayad`, `ho sakta hai`, `baad mein`, `pata nahi`, `dekhte hain`), or contains an inclusion condition (`"if budget allows"`, `"agar budget ho to"`). Benign closings (`"let me know if you have questions"`) are ignored. Vague words (`modern`, `simple`, `nice`, `soon`, `ASAP`, `urgent`, `jaldi`, `accha`, `mast`, `sundar`, `"some pages"`, `"etc"`) trigger **Unclear** only when inside the point's own quote.
5. **AI doubt, contradictions, merging, dates (`classify.js`)**: Any AI doubt flag keeps the point **Unclear**. If a feature is both requested and refused in the same message, both quotes are merged into one **Unclear** point with `needsReview: true`. Duplicates merge while keeping the most cautious label. Dates stay verbatim.
6. **Missing fields (`missingFields.js`)**: Covers exactly 7 fields: business or purpose, pages, who writes the text, who provides photos, deadline, design style, and contact method (only when a contact page or contact request exists). An Unclear point or exclusion already covers its field.
7. **Blockers, questions, Done when, checklist**:
   - Work items: page layout and navigation, one per page, each uncertain feature, visual design, final schedule.
   - Default links: text writer blocks every content page; deadline blocks final schedule; uncertain feature blocks itself; contact method blocks contact page; design style blocks visual design. Layout and navigation can start once at least one page is Confirmed.
   - Ordering: most blocked work items first, then category priority (`deadline`, `scope`, `design`, `other`), then message items before generated missing items.
   - Questions and "Done when" lines are built from plain templates (never AI calls). "Done when" lines only cover Confirmed deliverables and never Unclear or Excluded items.

## File Guide

### Root

- `.editorconfig`, `.prettierrc.json`, `.prettierignore`: Shared editor and Prettier formatting rules.
- `package.json`: Convenience scripts (`install:all`, `dev`, `test`, `build`, `eval`, `format`, `format:check`).
- `render.yaml`: Render free-tier web service blueprint pointing to `server/`.
- `docs/ARCHITECTURE.md`: This architecture and rules reference.
- `docs/PROJECT_PLAN.md`: Round 1 proposal mapping, success targets, and open items.
- `docs/TEST_CASES.md`: Edge cases and expected behavior matrix.
- `README.md`: Plain-English guide, setup, deployment, privacy notes, and credits.

### `server/src/`

- `index.js`: Loads config, constructs primary/backup AI client, and starts the HTTP server.
- `app.js`: Configures Express, `trust proxy`, CORS, JSON limit, routes, and error handlers.
- `config.js`: Reads and validates environment variables.
- `routes/review.js`: Exposes `GET /api/health`, `POST /api/review`, and `POST /api/recompute` (giving `/api/recompute` a separate higher limiter so editing never hits the AI rate limit).
- `middleware/rateLimit.js`: Per-IP rate limiter (default 10 requests/minute).
- `middleware/validate.js`: Strict payload validation for `/api/review` and `/api/recompute`.
- `middleware/errorHandler.js`: Safe JSON error responses without stack traces or message logging.
- `ai/aiClient.js`: Orchestrates Gemini primary and Groq backup extraction.
- `ai/aiHelpers.js`: Shared AI error classifier and single-retry JSON validation helper.
- `ai/geminiClient.js`: `@google/genai` wrapper with 20 s timeout and one retry on invalid JSON.
- `ai/groqClient.js`: Groq Chat Completions (`json_object`) backup client with 20 s timeout and one retry on invalid JSON.
- `ai/prompt.js`: System instructions treating messages as untrusted data (English + Hinglish).
- `ai/schema.js`: JSON Schema for Gemini plus strict parser stripping any injected labels.
- `core/mask.js`: Server-side masking safety net matching client behavior.
- `core/normalize.js`: Unicode-safe whitespace/quote normaliser and concept extractor.
- `core/quoteCheck.js`: Verbatim whole-word quote check and unsupported-feature filter.
- `core/clauses.js`: Sentence/clause splitter with hedge-only and leading-condition merging.
- `core/refusal.js`: Clear refusal, non-refusal negation, firm deadline, and list-reach rules.
- `core/uncertainty.js`: Questions, hedges, conditions, and quote-local vagueness checks.
- `core/classify.js`: Orchestrates rules, contradiction merging, deduplication, review, and recompute.
- `core/missingFields.js`: Computes the 7 Round 2 required missing fields.
- `core/blockers.js`: Builds work items, default blocking links, and `canStart` status.
- `core/questions.js`: Builds deduplicated, prioritized template questions.
- `core/doneWhen.js`: Builds "Done when" lines strictly from Confirmed items.
- `core/checklist.js`: Builds tickable ready vs waiting checklist entries.
- `core/fallbackExtract.js`: Keyword extractor used in partial mode when both Gemini and Groq are unavailable.
- `data/wordLists.js`: English and Hinglish vague, hedge, refusal, and synonym word lists.
- `data/fields.js`: Fixed Round 2 required fields and category tie-break order.
- `data/templates.js`: Plain-text question and "Done when" templates.

### `client/src/`

- `main.jsx`: Mounts React app and CSS stylesheets.
- `App.jsx`: Coordinates the start screen and spacious 4-tab review workbench (`Brief`, `Questions`, `Blocker map`, `Checklist`).
- `hooks/useTheme.js`: Light/dark mode toggle synced with `data-theme` (saves only theme choice).
- `hooks/useBriefReview.js`: Masking (before both `/api/review` and `/api/recompute`), silent `/api/health` pre-warm, review API calls, stale-response guards, brief/question edits, and recompute.
- `api/reviewApi.js`: `fetch` wrapper for `/api/health`, `/api/review`, and `/api/recompute` with timeout handling.
- `lib/mask.js`: Client-side email/phone masker and local placeholder restorer.
- `lib/highlight.js`: Maps quotes (including masked tokens) to safe highlighted spans.
- `lib/exportText.js`: Plain-text formatter for Brief, Questions, and Everything copies (including the quoted `ORIGINAL REQUEST`).
- `lib/pointHelpers.js`: Helper functions for inferring manual point fields and blocker links.
- `components/Header.jsx`: Sticky translucent header with `BriefReady.` wordmark, circular light/dark icon toggle, and `Try it` / `New request` action.
- `components/RequestInput.jsx`: Textarea with live 4000-character counter and one-click sample request presets.
- `components/MaskPreview.jsx`: Compact masking preview and required privacy notices before sending.
- `components/OriginalMessage.jsx`: Sticky/collapsible unmasked message with quote highlighting.
- `components/AddItemForm.jsx`: Shared 2-field form for adding a task or question.
- `components/BriefPanel.jsx`: Flat editorial sections for Confirmed, Unclear, Missing, collapsible Excluded, Done-when lines, and inline Add-point form.
- `components/PointRow.jsx`: Compact card row with solid/dashed status badge, `Edited by you` / `Added by you` provenance tags, quick status dropdown (while Missing items require typing an answer via `Add answer` before confirming), clickable monospace quote, and expandable Edit/Answer panel.
- `components/ExcludedList.jsx`: Excluded items with "Restore as Unclear".
- `components/QuestionList.jsx`: Priority-ordered numbered client questions with inline `Edit` / `Delete`, `+ Add a question`, and blocked tasks (`Blocks: ...`).
- `components/BlockerMap.jsx`: Ready-now work banner and task-to-question dependency table with batched checkbox editing.
- `components/Checklist.jsx`: Tickable checklist with progress bar split into ready and waiting groups.
- `components/CopyBar.jsx`: Persistent verdict, dot-indicator summary counts, Copy Brief/Questions/Everything bar with optional masked-copy toggle, and fallback textarea.
- `components/Notice.jsx`: Clean notification banner.
- `styles/tokens.css`, `base.css`, `app.css`: Warm-stone/obsidian design tokens (`Geist` & `Geist Mono`), light/dark mode, and responsive 360 px layout.
