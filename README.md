# BriefReady

> **"Know what you can start, and what to ask, before you say yes."**

BriefReady turns one client message about a **website project** (in English or romanised Hinglish) into an editable brief separating what is **Confirmed**, **Unclear**, **Missing**, and **Excluded** — with ordered questions, a blocker map, "Done when" lines, and a tickable checklist.

Built for freelancers, small studios, and student teams.

## Live Deployment (Round 2)

- **Live App (Vercel):** https://brief-ready-mu-gray.vercel.app
- **API Server (Render):** https://briefready-api-w5fp.onrender.com (`/api/health`)
- **Source Code (GitHub):** https://github.com/siddhntt/BriefReady

_(Note: Render's free tier sleeps after inactivity, so the first request after idle may take ~30–60 s while the server wakes up.)_

## Features (Round 2)

- **Clean landing & input workspace**: Centered editorial hero (`Turn a messy client message into a clear brief.`), one-click **Try it with a sample** action, 3 sample presets (Bakery, Hinglish Cafe, Dental Clinic), and a live 4,000-character counter.
- **Browser-side privacy masking**: Masks email addresses (`[EMAIL_1]`) and phone numbers (`[PHONE_1]`) before sending text to `/api/review` and before sending edited/manual items to `/api/recompute`, while leaving prices, years, and dates untouched. The original unmasked message never leaves the browser.
- **Strict verification + AI backup**: Gemini (`@google/genai`, `gemini-3.5-flash-lite`) extracts quoted facts only and can never mark an item `Confirmed`; if Gemini fails or hits rate limits, the server tries Groq (`openai/gpt-oss-120b`) before falling back to partial rule-based mode. Deterministic server rules check whole-word quotes, clauses, English/Hinglish refusals, hedge words, inclusion conditions, vagueness, contradictions, and duplicates.
- **Missing fields & ordered questions**: Flags only the 7 Round 2 fields (business/purpose, pages, text writer, photos, deadline, design style, and contact method when relevant). Questions are ordered by how many work items they block (`deadline` → `scope` → `design`).
- **Side-by-side 4-tab editable workbench**: Sticky `Original message` on the left (collapsible on mobile), underline tabs **`1. Brief`**, **`2. Questions`**, **`3. Blocker map`**, and **`4. Checklist`** on the right (including inline editing/deletion of questions and requirements), persistent verdict & **Copy** bar (`Brief`, `Questions`, `Everything`), clickable monospace quotes that highlight in the original message, circular **light/dark mode** toggle, and live `/api/recompute` updates without calling the AI again.
- **Plain-text copy**: Copies Brief, Questions, or Everything (including the quoted `ORIGINAL REQUEST`) formatted for WhatsApp and email with placeholders restored locally (plus an optional **"Keep emails & phones masked when copying"** toggle when sharing externally) and a fallback selectable box if clipboard access is blocked.
- **Graceful partial mode**: Starts and works even with no API key or when both AI providers fail/time out, using keyword rules and flagging everything found as `Unclear` with a clear notice.

## Screenshots

| Desktop Review Workbench (`1280px`)                                                | Mobile View (`390px`)                                                            |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| ![BriefReady bakery review screen on desktop](docs/screenshots/desktop-bakery.png) | ![BriefReady bakery review screen on mobile](docs/screenshots/mobile-bakery.png) |

## Folder Structure

```
.
├── .editorconfig              # Shared UTF-8, LF, and 2-space indentation settings
├── .gitignore                 # Excludes .env, node_modules, dist, and build artifacts
├── .prettierignore            # Excludes lockfiles, build outputs, and .env files
├── .prettierrc.json           # Shared Prettier formatting rules
├── README.md                  # Setup, usage, deployment, privacy, and team info
├── package.json               # Root scripts: install:all, dev, test, build, eval, format
├── render.yaml                # Render Blueprint for deploying the Express API server
├── docs/                      # Architecture, project plan, and test-case matrix
│   ├── ARCHITECTURE.md        # Data flow, deterministic rules, and module guide
│   ├── PROJECT_PLAN.md        # Round 1 proposal alignment, targets, and open items
│   └── TEST_CASES.md          # Edge-case and expected behavior matrix
├── client/                    # React + Vite frontend (JavaScript, plain CSS, Vercel config)
│   ├── src/api/               # HTTP client for /api/health, /api/review, and /api/recompute
│   ├── src/components/        # Focused UI panels, rows, tabs, copy bar, and notices
│   ├── src/lib/               # Pure masking, quote highlighting, and plain-text export helpers
│   ├── src/styles/            # Design tokens, base resets, and responsive layout styles
│   └── tests/                 # Vitest + Testing Library unit and UI tests
└── server/                    # Node.js + Express ES-module API server
    ├── scripts/               # Manual real-API evaluation runner (eval.js)
    ├── src/ai/                # Gemini primary, Groq backup, prompt, and JSON schema check
    ├── src/core/              # Pure deterministic rules, missing fields, blockers, fallback
    ├── src/data/              # Word lists, fixed Round 2 fields, and plain-text templates
    ├── src/middleware/        # Rate limiter, payload validation, and safe error handler
    ├── src/routes/            # /api/health, /api/review, and /api/recompute routes
    └── tests/                 # Vitest + Supertest tests and 30-sample fixtures/
```

## Requirements

- **Node.js** 20 or later (tested with Node 22.20.0)
- **npm** 10 or later
- A free **Google Gemini API key** (`GEMINI_API_KEY`, optional — without AI keys, the app still runs in partial rule-based mode)
- An optional **Groq API key** (`GROQ_API_KEY`, used automatically as backup if Gemini fails or reaches rate limits)

## Getting a Gemini API Key

1. Visit Google AI Studio: https://aistudio.google.com/
2. Sign in with a Google account and open **Get API key**.
3. Create an API key for a project and copy it somewhere safe.
4. Never commit the key to Git or place it in `client/.env`. It belongs only in `server/.env` (or Render environment variables).

## Local Setup

```bash
# 1. Install root, server, and client dependencies
npm run install:all

# 2. Copy env templates if .env files do not exist yet
#    Windows (PowerShell):
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
#    macOS / Linux:
#    cp server/.env.example server/.env && cp client/.env.example client/.env

# 3. (Optional) Paste your Gemini key into server/.env as GEMINI_API_KEY=...
#    Leave it blank to test partial rule-based mode without an API key.

# 4. Run both server (port 5000) and client (port 5173) together
npm run dev
```

Open `http://localhost:5173` in your browser and click **Try the bakery example**.

## Environment Variables

| File          | Variable                | Default                 | Purpose                                                    |
| ------------- | ----------------------- | ----------------------- | ---------------------------------------------------------- |
| `server/.env` | `PORT`                  | `5000`                  | Port the Express server listens on (`10000` on Render).    |
| `server/.env` | `GEMINI_API_KEY`        | _(empty)_               | Google Gemini API key. Blank runs partial rule-based mode. |
| `server/.env` | `GEMINI_MODEL`          | `gemini-3.5-flash-lite` | Gemini model ID passed to `@google/genai`.                 |
| `server/.env` | `GROQ_API_KEY`          | _(empty)_               | Optional backup Groq API key used if Gemini fails/limits.  |
| `server/.env` | `GROQ_MODEL`            | `openai/gpt-oss-120b`   | Backup Groq model ID used when `GROQ_API_KEY` is set.      |
| `server/.env` | `ALLOWED_ORIGIN`        | `http://localhost:5173` | Allowed browser origin(s) for CORS (comma-separated).      |
| `server/.env` | `MAX_INPUT_CHARS`       | `4000`                  | Maximum client message length accepted by the server.      |
| `server/.env` | `RATE_LIMIT_PER_MINUTE` | `10`                    | Requests per IP per minute on review/recompute routes.     |
| `client/.env` | `VITE_API_URL`          | `http://localhost:5000` | Base URL of the BriefReady API server.                     |

## Tests and Evaluation

```bash
# Run all server + client tests (no API key or network needed)
npm test

# Build the production frontend bundle into client/dist
npm run build

# Run the manual real-API evaluation across 30 English/Hinglish samples
# (requires GEMINI_API_KEY in server/.env; paced at ~6.5s per request for free-tier limits)
npm run eval
```

`npm run eval` reports:

- Confirmed quotes found verbatim in the message (target: 100%)
- Refused or unsure items mistakenly marked Confirmed (target: 0)
- Stated requirements found (target: at least 85%)

## Deployment (GitHub → Render → Vercel)

1. **Push to GitHub**
   - Initialize git (if not already a repo), confirm `git status` shows **no `.env` files**, and push to a GitHub repository.
2. **Deploy the server on Render**
   - Create a new **Web Service** on Render connected to your GitHub repo (or use the included `render.yaml` Blueprint).
   - Set **Root Directory** to `server`.
   - Build command: `npm install`
   - Start command: `npm start`
   - Health check path: `/api/health`
   - Add environment variables on Render:
     - `NODE_ENV=production`
     - `PORT=10000`
     - `GEMINI_API_KEY=<your-real-key>`
     - `GEMINI_MODEL=gemini-3.5-flash-lite`
     - `GROQ_API_KEY=<optional-backup-key>`
     - `GROQ_MODEL=openai/gpt-oss-120b`
     - `ALLOWED_ORIGIN=http://localhost:5173` (temporarily — update in step 4)
     - `MAX_INPUT_CHARS=4000`
     - `RATE_LIMIT_PER_MINUTE=10`
   - Copy the deployed Render URL (currently deployed at `https://briefready-api-w5fp.onrender.com`).
3. **Deploy the client on Vercel**
   - Import the same GitHub repository in Vercel.
   - Set **Root Directory** to `client`.
   - Framework preset: **Vite** (`Build Command: npm run build`, `Output Directory: dist`).
   - Add environment variable on Vercel:
     - `VITE_API_URL=https://briefready-api-w5fp.onrender.com` (your Render URL, no trailing slash)
   - Deploy and copy the Vercel URL (currently deployed at `https://brief-ready-mu-gray.vercel.app`).
4. **Update `ALLOWED_ORIGIN` on Render**
   - Back in Render, set `ALLOWED_ORIGIN` to your exact Vercel URL (`https://brief-ready-mu-gray.vercel.app`, no trailing slash).
   - Save and let Render redeploy so CORS permits requests from your live frontend.
   - Verify `<render-url>/api/health` returns `{"status":"ok","aiConfigured":true}` and test a full sample review on the live Vercel site.
   - Note: Render's free tier sleeps after inactivity; BriefReady keeps pasted text safe and shows _"Waking the server, this can take up to a minute"_ with a Retry button.

## Privacy Notes

- Emails and phone numbers are masked in the browser before anything is sent to the server, and masked again on the server as a safety net.
- **Names, business names, and street addresses are not automatically hidden.** Check the preview before sending.
- Request text and AI responses are never logged on the server and never stored in a database, `localStorage`, or `sessionStorage`. Only your light/dark theme choice is saved locally in `localStorage`.
- **Free-tier AI notice**: Google Gemini's free tier may use submitted content to improve Google products. Use **made-up client requests only** in this prototype.

## Known Limits

- Covers **website projects only** (not mobile apps, logo-only requests, or print design).
- Single-message input only (max 4000 characters), no multi-turn threads or saved history.
- Hinglish handling focuses on common romanised phrases covered in `server/src/data/wordLists.js`.
- Free-tier Gemini latency/rate limits can temporarily trigger partial rule-based mode.
- Names and street addresses are not auto-masked.

## Planned for Later (Outside Round 2)

- Additional project types (mobile apps, branding, design systems).
- Wider Hinglish and regional-language phrasing coverage.
- Multi-message thread ingestion and saved project briefs.
- PDF export and optional integrations after privacy hardening.

## Team

**ClariTech**

- **Srishti Tripathi** — Team leader and frontend
- **Siddhant Singh** — Backend
- **Aditya Goyal** — AI

## AI Use

- **Runtime AI:** Uses Google Gemini (`gemini-3.5-flash-lite`) with a Groq (`openai/gpt-oss-120b`) backup only to extract quoted requirements; all quote checks, certainty rules, blocker logic, templates, masking, and UI are handled by our code.
- **Development assistance:** We used an AI coding assistant (Google Antigravity / Gemini) for drafting docs, refactoring, and test checks, matching our Round 1 disclosure. The team designed the system, wrote and verified the core rules and tests, and takes full responsibility for the project.
