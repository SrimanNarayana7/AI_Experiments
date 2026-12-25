# AI Locator Generator

An AI-assisted test-automation tool that turns raw HTML/DOM (or a page URL) into ranked, stability-scored element locators and a complete, ready-to-use automation project.

Paste a DOM, choose a framework and language, and get:

- a primary locator plus ranked fallbacks for every interactive element;
- deterministic validation against the original DOM (uniqueness, attribute existence, fragile classes);
- a combined stability score with reasons and risks;
- a Page Object class and a multi-file project (pages, components, tabs, build config, README, `locator-report.json`);
- a downloadable ZIP of the generated project.

```text
INPUT DOM  ->  ANALYZE  ->  ANALYSIS  ->  ELEMENT LOCATORS  ->  PAGE OBJECT  ->  PROJECT ZIP
```

## Table of contents

- [Features](#features)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Running the app](#running-the-app)
- [LLM providers](#llm-providers)
- [LangFlow setup](#langflow-setup)
- [Large DOM handling](#large-dom-handling)
- [Deterministic locator validation](#deterministic-locator-validation)
- [API reference](#api-reference)
- [Frontend overview](#frontend-overview)
- [Generated project output](#generated-project-output)
- [Testing and quality checks](#testing-and-quality-checks)
- [Troubleshooting](#troubleshooting)
- [Documentation](#documentation)

## Features

- **Two input modes** — paste raw HTML/DOM in an editor-style panel (line numbers, character/line count, sample/paste/clear) or supply a page URL that the backend fetches statically (SSRF-guarded).
- **Deterministic DOM extraction** — cheerio strips scripts/styles and extracts every interactive element (`button`, `input`, `a`, `select`, `textarea`, …) with locator-friendly attributes (`id`, `name`, `role`, `aria-*`, `data-testid`, `data-cy`, placeholder, visible text).
- **AI locator analysis** — the configured LLM (direct OpenAI/Anthropic, LangFlow, or mock) scores candidate strategies (uniqueness, stability, readability, specificity, framework suitability) and returns a primary locator, fallbacks, reasons, and risks.
- **Framework and language support** — Selenium, Playwright, and Cypress; Java, Python, JavaScript, TypeScript, and C# (Cypress supports JavaScript/TypeScript only).
- **Large-DOM batching** — oversized element lists are split structurally, analyzed concurrently, merged, and ranked globally; long runs use an async job model with progress polling.
- **Deterministic validation** — every primary locator is checked against the original DOM; the AI score is combined with objective checks into a `finalScore`.
- **Logical automation architecture** — elements are assigned to inferred pages, components, and tabs; a complete multi-file project is generated with build config, README, and `locator-report.json`.
- **Premium results UI** — overview metrics and clickable insights, per-element locator cards, Page Object viewer with language tabs/regenerate/download, generated-file explorer, ZIP download, and a raw JSON view.
- **Server-side secrets** — LLM and LangFlow API keys stay in the backend; the frontend only talks to the backend adapter.

## Architecture

```text
React + Vite + TypeScript UI (:5178)
      |
      | POST /api/analyze
      v
Backend adapter — Node/Express + TypeScript (:4000)
      |
      +--> Input validation (framework/language combos, HTML size)
      |
      +--> DOM extraction/normalization (cheerio)
      |
      +--> Token estimation + structural batching (large DOMs)
      |
      +--> LLM analysis
      |       +--> OpenAI-compatible API (OpenAI, DeepSeek, Groq, Ollama, …)
      |       +--> Anthropic API
      |       +--> LangFlow Desktop (:7860) — AI Locator Analyzer flow
      |       +--> Mock provider (no key required)
      |
      +--> Strict JSON schema validation + repair + score clamping
      |
      +--> Deterministic locator validation against the original DOM
      |
      +--> Page/component/tab model + multi-file project generation
      |
      +--> ZIP packaging + job store (async polling for batched runs)
      |
      v
Results dashboard (Overview / Elements / Page Object / Generated Files / Raw JSON)
```

LLM and LangFlow API keys stay server-side. The frontend only ever talks to the backend adapter.

## Project structure

```text
Intelligent_Locator_Generation_Agent/
├── README.md                  # this file
├── .gitignore
├── start.ps1                  # one-shot start (backend + frontend)
├── stop.ps1                   # stop both dev servers
├── backend/                   # Express + TypeScript adapter (port 4000)
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── server.ts          # Express bootstrap, CORS, health route
│   │   ├── config.ts          # Environment configuration and defaults
│   │   ├── routes/            # /api/analyze, /api/analyze/:id, /download
│   │   ├── services/          # analyze orchestration, validation, batching
│   │   ├── analysis/          # batch merge, deterministic validation, job store
│   │   ├── dom/               # cheerio extraction, token estimator, chunker
│   │   ├── langflow/          # LangFlow client, batch runner, response parsing
│   │   ├── llm/               # OpenAI/Anthropic clients + mock provider
│   │   ├── pom/               # page/component/tab model, project generator, ZIP export
│   │   ├── prompt/            # system/user prompt builders
│   │   ├── validation/        # zod schema + JSON repair
│   │   ├── url/               # static page fetcher (SSRF-guarded)
│   │   └── types/             # framework/language definitions
│   └── test/                  # Vitest unit tests
├── frontend/                  # React 18 + Vite 6 + TypeScript + Tailwind v4 + Framer Motion (port 5178)
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts         # Port 5178, proxies /api -> localhost:4000
│   └── src/
│       ├── components/
│       │   ├── layout/        # AppShell, TopNav
│       │   ├── input/         # DomEditor, UrlInput, InputToolbar
│       │   ├── analysis/      # AnalysisSummary, InsightList, StabilityScore
│       │   ├── locators/      # LocatorCard (validation badges, copy class snippet)
│       │   ├── code/          # CodeViewer, PageObjectViewer, JsonViewer
│       │   └── common/        # Button, CopyButton, Badge, Tabs, Tooltip, StatusIndicator
│       ├── hooks/             # useLocatorAnalysis (polling for batched runs)
│       ├── pages/             # LocatorGenerator (results tabs, file explorer, ZIP download)
│       ├── services/          # api.ts
│       ├── types/             # locator.ts
│       ├── samples.ts         # Sample HTML for the empty state
│       ├── App.tsx
│       └── main.tsx
├── langflow/                  # Importable LangFlow Desktop flow + prompt artifact
│   ├── README.md
│   ├── flows/ai_locator_analyzer.json
│   └── prompts/locator_analysis.md
└── docs/                      # Design and planning documents
    ├── README.md
    ├── implementation-plan.md
    ├── ui-enhancements-plan.md
    └── v2-enhancement-plan.md
```

## Prerequisites

| Requirement | Version / Notes |
|---|---|
| Node.js | 18+ (20+ recommended; verified with Node 26) |
| npm | ships with Node (verified with npm 12) |
| A model provider | One of: OpenAI-compatible API key (OpenAI, DeepSeek, Groq, Ollama, …), Anthropic API key, LangFlow Desktop, or `LLM_PROVIDER=mock` |
| LangFlow Desktop | Optional — only required when `LLM_PROVIDER=langflow` (1.11.x, `http://localhost:7860`) |
| The `AI Locator Analyzer` flow | Optional — imported once into LangFlow Desktop when using the LangFlow provider |

No database, Docker, or browser automation is required.

## Installation

From the project root:

```powershell
cd backend
npm install
cd ..
cd frontend
npm install
```

Create the backend environment file:

```powershell
Copy-Item backend\.env.example backend\.env
```

Then edit `backend/.env` and choose a provider (see [Configuration](#configuration) and [LLM providers](#llm-providers)).

## Configuration

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and edit:

| Variable | Default | Description |
|---|---|---|
| `LLM_PROVIDER` | `openai` | `openai` \| `anthropic` \| `langflow` \| `mock` |
| `OPENAI_API_KEY` | empty | API key for the OpenAI-compatible provider |
| `OPENAI_MODEL` | `gpt-4o-mini` | Model name (e.g. `deepseek-chat`, `llama-3.3-70b-versatile`) |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | Optional OpenAI-compatible base URL (DeepSeek, Groq, Ollama, …) |
| `ANTHROPIC_API_KEY` | empty | Anthropic API key |
| `ANTHROPIC_MODEL` | `claude-sonnet-4-5` | Anthropic model name |
| `LANGFLOW_BASE_URL` | `http://localhost:7860` | LangFlow Desktop URL |
| `LANGFLOW_FLOW_ID` | empty | Flow id after importing into LangFlow Desktop |
| `LANGFLOW_API_KEY` | empty | LangFlow API key (Desktop 1.11 requires one) |
| `LANGFLOW_TIMEOUT_MS` | `300000` | Per-run timeout in milliseconds (5 min) |
| `PORT` | `4000` | Backend HTTP port |
| `MAX_HTML_CHARS` | `2000000` | Raw HTML size cap in characters |
| `BATCH_MAX_TOKENS` | `6000` | Token budget per batch before batching kicks in |
| `BATCH_MAX_BATCHES` | `12` | Hard cap on batch count (per-batch budget grows beyond this) |
| `BATCH_CONCURRENCY` | `3` | Concurrent batch requests |

### Frontend (`frontend/.env`)

| Variable | Default | Description |
|---|---|---|
| `VITE_API_URL` | `http://localhost:4000` | Backend base URL. The Vite dev server proxies `/api` to it, so no frontend env file is needed for local development. |

## Running the app

### One-shot start (PowerShell)

From the project root:

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

The script:

1. Checks that Node.js and npm are available.
2. Warns if `backend/.env` is missing.
3. Installs `backend/` and `frontend/` dependencies if missing.
4. Starts the backend in a new PowerShell window → http://localhost:4000.
5. Starts the frontend in a new PowerShell window → http://localhost:5178.
6. Prints the backend health check once it is reachable.

Stop both servers:

```powershell
powershell -ExecutionPolicy Bypass -File .\stop.ps1
```

`stop.ps1` kills whatever listens on ports 4000 and 5178; LangFlow Desktop is left running.

### Manual start (two terminals)

Backend:

```powershell
cd backend
npm run dev        # tsx watch -> http://localhost:4000
```

Frontend:

```powershell
cd frontend
npm run dev        # vite -> http://localhost:5178
```

### Production build

```powershell
cd backend
npm run build
npm start

cd frontend
npm run build
npm run preview
```

## LLM providers

Set `LLM_PROVIDER` in `backend/.env`:

| Provider | Required settings | Notes |
|---|---|---|
| `openai` | `OPENAI_API_KEY`, `OPENAI_MODEL`, optional `OPENAI_BASE_URL` | Works with any OpenAI-compatible endpoint: OpenAI, DeepSeek (`https://api.deepseek.com/v1` + `deepseek-chat`), Groq (`https://api.groq.com/openai/v1`), local Ollama, etc. |
| `anthropic` | `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Calls the Anthropic Messages API directly. |
| `langflow` | `LANGFLOW_FLOW_ID`, `LANGFLOW_API_KEY`, `LANGFLOW_BASE_URL` | Runs the `AI Locator Analyzer` flow in LangFlow Desktop. See [LangFlow setup](#langflow-setup). |
| `mock` | none | Deterministic sample analysis for UI development and end-to-end testing without any key. |

Example — DeepSeek via the OpenAI-compatible endpoint:

```env
LLM_PROVIDER=openai
OPENAI_BASE_URL=https://api.deepseek.com/v1
OPENAI_API_KEY=<your DeepSeek key>
OPENAI_MODEL=deepseek-chat
```

Example — Groq via the OpenAI-compatible endpoint:

```env
LLM_PROVIDER=openai
OPENAI_BASE_URL=https://api.groq.com/openai/v1
OPENAI_API_KEY=<your Groq key>
OPENAI_MODEL=llama-3.3-70b-versatile
```

## LangFlow setup

1. Install and start **LangFlow Desktop 1.11.x**. It serves `http://localhost:7860`.
2. **New Project → Import** and select `langflow/flows/ai_locator_analyzer.json`. Importing also installs the two custom components (**DOM Processor**, **JSON Response Parser**) into Desktop.
3. Open the **AI Locator Analyzer** node and pick your model (ships as OpenAI-compatible `deepseek-chat`). Set the provider API key in LangFlow global variables or the node's `API Key` field.
4. Create an API key in **Settings → API Keys** (Desktop requires one to call the run endpoint).
5. Copy the **flow id** from the flow URL and the API key into `backend/.env`:

```env
LLM_PROVIDER=langflow
LANGFLOW_BASE_URL=http://localhost:7860
LANGFLOW_FLOW_ID=<flow id from the URL>
LANGFLOW_API_KEY=<LangFlow API key>
```

6. Restart the backend and analyze as usual. The health badge shows `API · langflow`.

Flow pipeline: **Chat Input → DOM Processor → Locator Analysis Prompt → Chat Model → JSON Response Parser → Chat Output**. The backend sends a JSON envelope (`framework`, `language`, `elementList`, `warnings`, `sourceNote`, `contextNote`) as the run `input_value` — no LangFlow tweaks needed. Everything else (validation, extraction, schema checks, POM guarantee) stays deterministic on the backend side. See [langflow/README.md](langflow/README.md) for full details.

## Large DOM handling

The pipeline never fails just because the HTML is large:

1. **Deterministic extraction** — cheerio extracts every interactive element with stable ids (`el-0000`, `el-0001`, …) and structural context (form, section, nav/header/footer, tablist, repeated class signature).
2. **Token budgeting** — each batch is estimated with a ~4 chars/token heuristic against `BATCH_MAX_TOKENS`.
3. **Structural batching** — if the element list exceeds the budget, it is split on element boundaries (never raw character ranges), keeps related controls (same form/section) together, and respects `BATCH_MAX_BATCHES` by growing the per-batch budget instead.
4. **Concurrent batch runs** — batches run with bounded concurrency (`BATCH_CONCURRENCY`) and one retry per failed batch.
5. **Merge + global ranking** — batch results are merged by element id, deduplicated, deterministically validated, and ranked once globally; the summary is recomputed from final scores.

For long-running batched runs the API switches to a job model (see [API reference](#api-reference)); the UI shows per-batch progress.

## Deterministic locator validation

The LLM is responsible for reasoning; objective checks run on the backend against the original DOM. For every primary locator:

- selector syntax;
- referenced attribute existence;
- uniqueness (match count);
- match against the intended element;
- duplicate selectors across elements;
- fragile generated classes (CSS-in-JS hashes).

Each element carries a `validation` result (`valid` / `ambiguous` / `not-found` / `fragile`) and a combined `finalScore` (AI score adjusted by objective checks). The summary's `highConfidence` and `avgScore` are recomputed from final scores.

## API reference

Base URL: `http://localhost:4000`

### `GET /api/health`

Returns the backend status and active provider:

```json
{ "status": "ok", "provider": "langflow" }
```

### `POST /api/analyze`

Request body — provide `html` XOR `pageUrl`:

```json
{
  "html": "<button id='login'>Login</button>",
  "framework": "playwright",
  "language": "typescript"
}
```

Supported frameworks: `selenium`, `playwright`, `cypress`.
Supported languages: `java`, `python`, `javascript`, `typescript`, `csharp` (Cypress supports `javascript`/`typescript` only).

Small DOMs complete synchronously (`200`):

```json
{
  "success": true,
  "status": "completed",
  "analysisId": "…",
  "analysis": { "summary": { "…": "…" }, "elements": [ "…" ], "pageObjectClass": { "…": "…" } },
  "files": [ { "path": "src/pages/LoginPage.ts", "content": "…", "kind": "page" } ],
  "project": { "pages": 1, "components": 1, "tabs": 0, "elementsAnalyzed": 4, "stable": 2, "avgScore": 88, "fileCount": 6 },
  "processing": { "batched": false, "batchCount": 1, "elementsExtracted": 4, "completedBatches": 0 },
  "domStats": { "htmlChars": 301, "estimatedTokens": 64 }
}
```

Large DOMs (batched) return `202` immediately:

```json
{
  "success": true,
  "analysisId": "…",
  "status": "processing",
  "processing": { "batched": true, "batchCount": 8, "elementsExtracted": 127, "completedBatches": 0 },
  "domStats": { "htmlChars": 1840000, "estimatedTokens": 42000 }
}
```

### `GET /api/analyze/{analysisId}`

Poll a batched analysis:

```json
{
  "success": true,
  "analysisId": "…",
  "status": "processing | completed | failed",
  "processing": { "batched": true, "batchCount": 8, "elementsExtracted": 127, "completedBatches": 3 },
  "domStats": { "htmlChars": 1840000, "estimatedTokens": 42000 },
  "analysis": { "…": "present when completed" },
  "files": [ "…" ],
  "project": { "…": "…" },
  "error": "present when failed"
}
```

### `GET /api/analyze/{analysisId}/download`

Returns the complete automation project as `ai-locator-project.zip`.

### Error responses

Errors use `{ "success": false, "error": "..." }`:

| Status | Cause |
|---|---|
| `400` | Missing HTML/URL, both supplied, unsupported framework/language combination, input is not HTML, or URL fetch rejected (SSRF guard) |
| `404` | Analysis id not found or expired |
| `413` | HTML exceeds `MAX_HTML_CHARS` |
| `422` | No interactive elements found |
| `502` | LLM or LangFlow failure (timeout, auth, invalid JSON after retry) |

## Frontend overview

- **TopNav** — brand, API status indicator with pulse, framework/language selectors, dark/light theme toggle.
- **DOM Input** — editor-style panel (line numbers, char/line count, paste/sample/clear) and a Page URL mode that fetches static HTML server-side.
- **Analyze DOM** — gradient primary CTA with loading shimmer and spinner.
- **Analysis panel** — metric cards (elements, stable, stability), animated stability bar, "completed in Xs", DOM size/token stats, and clickable insights that filter results (highly stable / structural selectors / needs `data-testid`).
- **Results tabs**
  - **Overview** — metrics, insights, top locators.
  - **Elements** — per-element cards: tag icon, stability score bar, recommended badge, locator with copy, validation badges, expandable alternatives, risks.
  - **Page Object** — complete class with language tabs (re-runs analysis for the chosen language), Regenerate, Download, copy, expand/collapse.
  - **Generated Files** — grouped file explorer (Pages / Components / Tabs / Project) with code preview, copy, and **Download Automation Project** (ZIP).
  - **Raw JSON** — collapsible colorized JSON viewer.
- All states covered: empty (sample CTA), animated loading steps (and batch progress for large DOMs), premium error panel with Retry/Clear, smooth success transition.

## Generated project output

The ZIP (`ai-locator-project.zip`) contains the generated multi-file project:

```text
ai-locator-project/
├── README.md                  # framework, language, counts, setup notes
├── locator-report.json        # full element-level report (scores, validation, ownership)
├── pom.xml                    # Java (Selenium / Playwright)
│   or package.json + tsconfig.json   # JavaScript / TypeScript
│   or requirements.txt        # Python
└── src/
    ├── pages/                 # inferred Page Objects
    ├── components/            # reusable / repeated sections
    └── tabs/                  # substantial independent tabs
```

Filenames are sanitized and path traversal is blocked. Elements are assigned to logical owners from DOM structure and semantics; insignificant elements stay inside their owning class rather than becoming separate files.

## Testing and quality checks

Backend:

```powershell
cd backend
npm run typecheck
npm test
npm run build
```

Backend unit tests (Vitest) cover token estimation, DOM chunking (order/ids/batch cap), batch merge, deterministic locator validation, page/component/tab inference, ZIP path-traversal protection, and URL SSRF guards.

Frontend:

```powershell
cd frontend
npm run build
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Langflow workflow not found. Check the flow id.` | The flow was re-imported and got a new id. Update `LANGFLOW_FLOW_ID` in `backend/.env` and restart the backend. |
| `Langflow rejected the API key.` | Create/refresh the API key in LangFlow Desktop → Settings → API Keys and update `LANGFLOW_API_KEY`. |
| `Unable to reach Langflow.` | Start LangFlow Desktop and confirm `http://localhost:7860/health` returns `{"status":"ok"}`. |
| `OPENAI_API_KEY is not configured on the server.` | Set `OPENAI_API_KEY` in `backend/.env`, or switch to `LLM_PROVIDER=mock` / `langflow`. |
| `No interactive elements found.` | The HTML has no buttons/links/inputs/selects/textareas, or a URL was supplied but the page is JS-rendered (paste the rendered DOM instead). |
| `Input does not look like HTML.` | Paste full HTML/DOM markup, not plain text or a bare URL (use the Page URL mode for URLs). |
| Ports already in use | Run `stop.ps1`, or free ports 4000/5178 manually. |
| Frontend shows API disconnected | Confirm the backend is running on port 4000 and `VITE_API_URL` (if set) matches it. |

## Documentation

- [docs/README.md](docs/README.md) — index of design and planning documents.
- [docs/implementation-plan.md](docs/implementation-plan.md) — original v1 implementation plan.
- [docs/ui-enhancements-plan.md](docs/ui-enhancements-plan.md) — frontend redesign brief.
- [docs/v2-enhancement-plan.md](docs/v2-enhancement-plan.md) — large-DOM, validation, project export, and hardening plan.
- [langflow/README.md](langflow/README.md) — LangFlow flow import and pipeline details.
