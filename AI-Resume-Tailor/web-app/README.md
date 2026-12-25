# Resume Tailor Web App

React + Vite frontend and Express backend for tailoring a master resume to a job description. The app produces a fit-gap match table, a tailored resume spec, a highlighted preview, and working or clean DOCX/PDF downloads.

## Prerequisites

- Node.js 18 or newer and npm
- An OpenAI-compatible `chat/completions` endpoint (DeepSeek, OpenAI, Groq, LM Studio, or local Ollama)
- For local Ollama: a pulled model such as `qwen3:8b` and base URL `http://localhost:11434/v1`; use any non-empty API key value such as `ollama`

## Install and run

Run from this `web-app/` directory:

```bash
npm install
npm run dev
```

- Frontend: http://localhost:5174
- API: http://localhost:8787

`npm run dev` starts the Express API and the Vite dev server with `concurrently`. The Vite server proxies `/api` requests to `http://localhost:8787`.

If port 5174 is in use:

```bash
npm run dev:web -- --port 5175
```

If port 8787 is in use, set the `PORT` environment variable before starting `npm run dev:server`.

### Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start API and frontend together |
| `npm run dev:server` | Start only `server/index.js` |
| `npm run dev:web` | Start only Vite |
| `npm run build` | Build the frontend into `dist/` |

## Configure the LLM

Open **Settings** in the app and set Base URL, API Key, and Model. Configuration is saved in browser localStorage under `rt-config` and sent with each API request. It is not stored on the server or committed to the repository.

Default values are `https://api.deepseek.com/v1`, empty API key, and `deepseek-v4-pro`. Example configurations:

| Provider | Base URL | API Key | Model |
|---|---|---|---|
| DeepSeek | `https://api.deepseek.com/v1` | provider key | `deepseek-v4-pro` |
| OpenAI | `https://api.openai.com/v1` | provider key | model id |
| Groq | `https://api.groq.com/openai/v1` | provider key | model id |
| Ollama | `http://localhost:11434/v1` | `ollama` (any non-empty value) | pulled model name |
| LM Studio | `http://localhost:1234/v1` | any non-empty value | loaded model name |

## Workflow

1. **Input** — paste the master resume and job description, or upload a resume (PDF, DOCX, TXT, MD) and a CSV job list with `Company,Job Title,Job Description` columns. Click **Analyze match**.
2. **Match table** — review requirements classified as Match, Partial, or Absent, the fit estimate, and the absent list. This gate runs before any rewrite. Click **Generate resume**.
3. **Resume** — review the highlighted preview and download DOCX/PDF working or clean copies, or export the JSON spec. Clean exports return HTTP 422 while placeholders remain.

## Project structure

```text
web-app/
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── server/
│   ├── index.js                # Express routes and error handling
│   ├── services/
│   │   ├── llm.js              # OpenAI-compatible client and JSON parser
│   │   ├── prompts.js          # Analyze and generate prompts
│   │   └── extract.js          # Upload text extraction
│   └── renderers/
│       ├── docx.js             # Resume spec to DOCX
│       └── pdf.js              # Resume spec to PDF
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── styles.css
    ├── api/client.js
    ├── components/             # Step, settings, preview, and error components
    └── utils/                  # Config persistence and resume helpers
```

## API endpoints

| Method | Path | Body | Returns |
|---|---|---|---|
| `GET` | `/api/health` | — | `{ ok: true }` |
| `POST` | `/api/extract` | multipart `file` | `{ text, filename }` |
| `POST` | `/api/analyze` | `{ resume, jd, config }` | `{ analysis }` |
| `POST` | `/api/generate` | `{ resume, jd, analysis, config }` | `{ spec }` |
| `POST` | `/api/render` | `{ spec, clean, format }` | DOCX or PDF attachment |

`config` is `{ baseUrl, apiKey, model }`. `format` defaults to `docx`; pass `pdf` for PDF. A clean render with remaining placeholders returns `422` with an `error` message and `placeholders` list.

For the full project documentation, see the repository root [`README.md`](../README.md) and [`docs/architecture.md`](../docs/architecture.md).
