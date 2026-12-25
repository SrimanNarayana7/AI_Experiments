# AI Resume Tailor

AI Resume Tailor is a toolkit for tailoring an existing resume to a specific job description in an honest, ATS-safe way. Every change is visible so the candidate can review and approve it before sending.

The repository ships two ways to do the same job:

- **`web-app/`** — a React + Vite web application with an Express backend. It accepts a master resume and job description, produces a fit-gap match table, generates a tailored resume, previews it with highlighted edits, and exports working and clean `.docx` / `.pdf` files.
- **`resume-tailor/`** — an Agent Skill that follows the same six-step methodology inside an AI agent, with reference guides and a standalone `.docx` rendering script.

## What it does

- **Fit-gap match table** — classifies each job requirement as Match, Partial, or Absent before any rewriting starts.
- **Honest tailoring** — never invents skills, tools, employers, dates, or metrics. Missing facts become `[placeholders]` for the candidate to fill.
- **Auditable edits** — inline markup highlights changes made for the job description, flags candidate-only placeholders, and emphasizes metrics.
- **Multiple outputs** — highlighted preview, working and clean DOCX/PDF downloads, and JSON spec export.
- **Flexible model support** — works with any OpenAI-compatible `chat/completions` endpoint, including DeepSeek, OpenAI, Groq, LM Studio, and local Ollama.
- **Resume and JD ingestion** — paste text or upload PDF/DOCX resumes and CSV job lists.
- **Clean-copy guardrail** — clean downloads are refused with HTTP 422 while placeholders remain.

## Repository layout

```text
AI-Resume-Tailor/
├── README.md                       # Project overview, setup, and usage
├── docs/
│   └── architecture.md             # Architecture, data flow, and design decisions
├── resume-tailor/                  # Agent Skill (directory name matches skill name)
│   ├── SKILL.md                    # Six-step workflow and non-negotiables
│   ├── references/
│   │   ├── resume-json.md          # Resume spec schema and worked example
│   │   └── writing-rules.md        # Bullet formulas, ATS rules, review mode
│   ├── scripts/
│   │   └── build_resume.js         # Standalone resume spec -> .docx renderer
│   └── package.json                # Renderer dependency (docx)
└── web-app/                        # React + Vite frontend and Express API
    ├── README.md                   # Web app setup, usage, and endpoints
    ├── index.html
    ├── package.json
    ├── package-lock.json
    ├── vite.config.js              # Dev server on 5174, proxies /api -> 8787
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── server/
    │   ├── index.js                # Express routes, validation, error handling
    │   ├── services/
    │   │   ├── llm.js              # OpenAI-compatible chat client and JSON parser
    │   │   ├── prompts.js          # Analysis and generation prompts
    │   │   └── extract.js          # PDF/DOCX/text extraction for uploads
    │   └── renderers/
    │       ├── docx.js             # Resume spec -> .docx renderer
    │       └── pdf.js              # Resume spec -> .pdf renderer
    └── src/
        ├── main.jsx                # React entry point
        ├── App.jsx                 # Wizard state and request orchestration
        ├── styles.css              # Tailwind base and shared UI classes
        ├── api/
        │   └── client.js           # Fetch wrappers for /api endpoints
        ├── components/
        │   ├── StepNav.jsx         # Three-step progress indicator
        │   ├── SettingsPanel.jsx   # LLM base URL, API key, and model settings
        │   ├── ErrorBanner.jsx     # Inline error display
        │   ├── ResumeInputStep.jsx # Resume and job description input
        │   ├── MatchTableStep.jsx  # Fit-gap match table and gate
        │   ├── ResumeOutputStep.jsx# Preview and download actions
        │   └── ResumePreview.jsx   # Renders inline markup in the resume
        └── utils/
            ├── config.js           # Default LLM config and localStorage helpers
            └── resume.js           # CSV parsing, verdict normalization, downloads
```

## Prerequisites

- **Node.js 18 or newer** and **npm** (tested with Node 26, npm 12).
- **An OpenAI-compatible LLM endpoint** — one of:
  - DeepSeek (default configuration: `https://api.deepseek.com/v1`, requires an API key)
  - OpenAI (`https://api.openai.com/v1`)
  - Groq (`https://api.groq.com/openai/v1`)
  - LM Studio (`http://localhost:1234/v1`)
  - Local Ollama (`http://localhost:11434/v1`); pull a model first, for example `ollama pull qwen3:8b`. Ollama ignores the API key, but the app requires a non-empty value such as `ollama`.
- **An Agent Skills-compatible agent** (optional) if you want to use the `resume-tailor/` skill.

## Install and run the web app

```bash
cd web-app
npm install
npm run dev
```

The development command starts both processes:

- Web UI: http://localhost:5174
- API: http://localhost:8787

If port 5174 is already in use, run the frontend on another port; the proxy still targets `localhost:8787`:

```bash
npm run dev:web -- --port 5175
```

To change the API port, set `PORT` before starting the server:

```bash
# macOS / Linux
PORT=9000 npm run dev:server

# Windows PowerShell
$env:PORT = "9000"; npm run dev:server
```

Other scripts:

| Command | Description |
|---|---|
| `npm run dev` | Start the API and Vite dev server together |
| `npm run dev:server` | Start only the Express API |
| `npm run dev:web` | Start only the Vite frontend |
| `npm run build` | Build the frontend for production into `dist/` |

## Configure the LLM

Open **Settings** in the web app and enter:

| Field | Description | Examples |
|---|---|---|
| Base URL | Base path of an OpenAI-compatible API | `https://api.deepseek.com/v1`, `http://localhost:11434/v1` |
| API Key | Bearer token for the endpoint | DeepSeek/OpenAI key, or `ollama` for local Ollama |
| Model | Model name accepted by the endpoint | `deepseek-v4-pro`, `qwen3:8b` |

Settings are stored in the browser under localStorage key `rt-config` and sent with each API request. They are never stored on the server or committed to the repository. The defaults are DeepSeek (`https://api.deepseek.com/v1`, `deepseek-v4-pro`, empty API key), so the first run requires entering valid settings.

## Use the web app

1. **Input** — paste or upload a master resume (`.pdf`, `.docx`, `.txt`, `.md`), and paste a job description or upload a CSV with `Company,Job Title,Job Description` columns. Click **Analyze match**.
2. **Match table** — review each requirement as Match, Partial, or Absent, along with the blunt fit estimate and the list of absent items that will not be added. Click **Generate resume** only after the match table is acceptable.
3. **Resume** — review the highlighted preview, then download the working or clean resume as DOCX or PDF, or export the resume JSON spec. A clean copy is blocked with HTTP 422 if any `[placeholder]` remains.

Inline markup renders as follows:

| Markup | Preview appearance | Meaning |
|---|---|---|
| `==text==` | Yellow highlight | A change made for this job description |
| `[text]` | Red bold | A fact only the candidate can supply |
| `**text**` | Bold | A metric or term worth emphasizing |

## Use the skill

The `resume-tailor/` directory is a standard Agent Skill. Use it in an Agent Skills-compatible agent by invoking `/resume-tailor`, or install the directory into the agent's skills location. For Command Code, global skills live at `~/.commandcode/skills/`:

```bash
# Copy or symlink the skill folder so the directory name matches the skill name
cp -r resume-tailor ~/.commandcode/skills/resume-tailor
```

The skill's workflow: read inputs, extract real job requirements, cross-reference against the resume, report the match table, build the resume, then deliver it. The non-negotiables are the same as the web app: never invent experience or metrics, numbers come from the candidate as `[placeholders]`, and reframing is allowed while relabelling is not.

The skill includes a standalone renderer for resume JSON specs. Install its dependency once:

```bash
cd resume-tailor
npm install
node scripts/build_resume.js spec.json            # working copy
node scripts/build_resume.js spec.json --clean    # send-ready copy; fails on placeholders
```

For schema details and the worked example, see [`resume-tailor/references/resume-json.md`](resume-tailor/references/resume-json.md). For ATS rules and bullet formulas, see [`resume-tailor/references/writing-rules.md`](resume-tailor/references/writing-rules.md).

## API reference

The Express API runs on port 8787 by default. All endpoints return JSON except `/api/render`, which returns a file.

| Method | Path | Request | Response |
|---|---|---|---|
| `GET` | `/api/health` | — | `{ "ok": true }` |
| `POST` | `/api/extract` | `multipart/form-data` with `file` | `{ text, filename }` |
| `POST` | `/api/analyze` | `{ resume, jd, config }` | `{ analysis: { requirements, matchTable, fit, absent } }` |
| `POST` | `/api/generate` | `{ resume, jd, analysis, config }` | `{ spec }` |
| `POST` | `/api/render` | `{ spec, clean?, format? }` | DOCX or PDF binary attachment |

- `config` is `{ baseUrl, apiKey, model }`.
- `format` is `"docx"` (default) or `"pdf"`.
- `clean: true` checks for remaining `[placeholders]`; if any exist, the endpoint responds `422` with an `error` message and a `placeholders` array.

## Architecture

See [`docs/architecture.md`](docs/architecture.md) for the full design: system components, request flows, frontend state, backend modules, LLM integration, renderers, error handling, and extension points.

## Troubleshooting

| Problem | Fix |
|---|---|
| Frontend port 5174 already in use | Run `npm run dev:web -- --port 5175`; the `/api` proxy remains pointed at port 8787 |
| API port 8787 already in use | Set `PORT` before starting `npm run dev:server` |
| LLM request returns 404 or connection refused | Check the Base URL includes the version path, e.g. `http://localhost:11434/v1` for Ollama, and that the service is running |
| Clean download fails with 422 | Fill or remove every `[placeholder]` reported in the error, then download again |
| `vite` or other dev dependency missing after install | If npm runs with production mode, reinstall with `npm ci --include=dev` |
| Resume upload cannot be read | Use a text-based PDF or DOCX; scanned image PDFs have no extractable text |
| Ollama returns an API key error | Enter any non-empty key such as `ollama` in Settings |

## Privacy

Resume and job description text is forwarded to the LLM endpoint configured in Settings. LLM configuration remains in browser localStorage and is sent per request; the backend does not persist it or uploaded documents.
