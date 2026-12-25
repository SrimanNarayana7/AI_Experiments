# AI Resume Tailor — Architecture

## Overview

AI Resume Tailor provides two implementations of the same resume tailoring workflow:

- **Agent Skill (`resume-tailor/`)** — instructions and reference material for an Agent Skills-compatible agent, plus a standalone DOCX renderer.
- **Web application (`web-app/`)** — a React single-page frontend and an Express API that perform the workflow without requiring a specific agent.

Both implementations share the same principles: assess fit before rewriting, never invent candidate experience, make every edit visible, and refuse to produce a clean copy while placeholders remain.

## System components

```text
Browser (React + Vite, port 5174)
  │
  │  /api/* (proxied by Vite in development)
  ▼
Express API (port 8787)
  ├── services/llm.js        → OpenAI-compatible chat/completions endpoint
  ├── services/prompts.js    → analyze and generate prompt construction
  ├── services/extract.js    → PDF/DOCX/text upload extraction
  ├── renderers/docx.js      → resume spec to DOCX
  └── renderers/pdf.js       → resume spec to PDF
```

The LLM endpoint is configured by the user in the browser and sent with each request. The backend does not store credentials or documents.

## Repository structure

```text
AI-Resume-Tailor/
├── README.md
├── docs/architecture.md
├── resume-tailor/
│   ├── SKILL.md
│   ├── references/resume-json.md
│   ├── references/writing-rules.md
│   ├── scripts/build_resume.js
│   └── package.json
└── web-app/
    ├── README.md
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── server/
    │   ├── index.js
    │   ├── services/
    │   │   ├── llm.js
    │   │   ├── prompts.js
    │   │   └── extract.js
    │   └── renderers/
    │       ├── docx.js
    │       └── pdf.js
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── styles.css
        ├── api/client.js
        ├── components/
        │   ├── ErrorBanner.jsx
        │   ├── MatchTableStep.jsx
        │   ├── ResumeInputStep.jsx
        │   ├── ResumeOutputStep.jsx
        │   ├── ResumePreview.jsx
        │   ├── SettingsPanel.jsx
        │   └── StepNav.jsx
        └── utils/
            ├── config.js
            └── resume.js
```

## Frontend architecture

- **`src/App.jsx`** owns the three-step wizard state (`step`), form inputs, LLM configuration, loading and error state, analysis result, and resume spec. It delegates rendering to step components and orchestrates API calls.
- **`src/components/ResumeInputStep.jsx`** renders the resume and job description editors, file upload controls, CSV job chips, and the Analyze action.
- **`src/components/MatchTableStep.jsx`** renders the fit-gap table, requirement list, absent list, and the Generate action. It normalizes row shapes returned by the model through `utils/resume.js`.
- **`src/components/ResumeOutputStep.jsx`** renders clean-copy warnings, download buttons, JSON export, and the resume preview.
- **`src/components/ResumePreview.jsx`** converts inline markup into styled React elements: yellow highlight for `==text==`, red bold for `[text]`, bold for `**text**`.
- **`src/components/SettingsPanel.jsx`** edits the base URL, API key, and model.
- **`src/api/client.js`** wraps all `/api` requests and converts error responses into JavaScript errors, including placeholder lists from 422 responses.
- **`src/utils/config.js`** defines default LLM settings and reads/writes localStorage key `rt-config`.
- **`src/utils/resume.js`** contains verdict normalization, CSV parsing, JD text formatting, download helpers, and step definitions.

The Vite configuration serves the frontend on port 5174 and proxies `/api` to `http://localhost:8787`.

## Backend architecture

`server/index.js` defines the Express application:

| Endpoint | Handler behavior |
|---|---|
| `GET /api/health` | Returns `{ ok: true }` |
| `POST /api/extract` | Accepts a multipart file up to 10 MB, extracts text, returns `{ text, filename }` |
| `POST /api/analyze` | Calls the LLM with analysis prompts and returns parsed JSON as `{ analysis }` |
| `POST /api/generate` | Calls the LLM with generation prompts and returns parsed JSON as `{ spec }` |
| `POST /api/render` | Audits placeholders for clean copies, renders DOCX or PDF, sends it as an attachment |

Request bodies are validated for required fields (`resume` and `jd` for analysis/generation, `file` for extraction, `spec` for rendering). Errors are handled by a central error middleware returning `{ error }`.

### LLM layer (`server/services/llm.js`)

`chat(messages, config)` validates `baseUrl`, `apiKey`, and `model`, then sends a POST request to `baseUrl + '/chat/completions'` with a bearer token and `temperature: 0.2`. It extracts `choices[0].message.content`.

`parseJson(content)` removes Markdown code fences, attempts a direct JSON parse, and falls back to extracting the first JSON object from surrounding text.

### Prompt layer (`server/services/prompts.js`)

The prompts encode the skill's methodology:

1. **Analyze** — extract hard requirements, responsibilities, seniority signals, domain, and recurring vocabulary; classify each requirement as Match, Partial, or Absent; produce a blunt fit estimate and explicit absent list. Expected JSON: `{ requirements, matchTable, fit, absent }`.
2. **Generate** — produce a resume spec with inline markup and honor all non-negotiables: no invented facts, candidate-only facts as placeholders, visible reframing. Expected JSON: the resume spec schema defined in `resume-tailor/references/resume-json.md`.

### Extraction (`server/services/extract.js`)

- PDF uploads use `pdf-parse`.
- DOCX uploads use `mammoth` to extract raw text.
- Plain text formats are decoded directly.

### Renderers

- **`server/renderers/docx.js`** renders the resume spec to DOCX with the `docx` package. It applies default theme values from `spec.theme`, renders inline markup, audits placeholders, and refuses a clean build when placeholders exist.
- **`server/renderers/pdf.js`** renders the same spec to PDF with `pdfkit`.

Both renderers return buffers; Express sets the appropriate content type and attachment filename.

## Request flows

### Analyze

1. The frontend sends `{ resume, jd, config }` to `POST /api/analyze`.
2. The API creates system and user prompts from the resume and job description.
3. `chat()` calls the configured OpenAI-compatible endpoint.
4. `parseJson()` validates the model output.
5. The response `{ analysis }` drives the match table step.

### Generate

1. The frontend sends the resume, job description, accepted analysis, and config to `POST /api/generate`.
2. The generation prompt includes the analysis so absent requirements are not added.
3. The parsed response `{ spec }` drives the preview and export actions.

### Render

1. The frontend sends `{ spec, clean, format }` to `POST /api/render`.
2. For `clean: true`, the server audits the spec for `[placeholders]` and returns `422` with `{ error, placeholders }` if any remain.
3. Otherwise the server renders DOCX or PDF and returns it as a binary attachment.

## Configuration and privacy

LLM configuration is entered in the browser Settings panel and stored in localStorage key `rt-config`. Each request includes the configuration in its body. The defaults are `https://api.deepseek.com/v1`, an empty API key, and `deepseek-v4-pro`. The backend does not persist configuration, uploaded documents, or generated resumes.

## Error handling

- Missing `resume` or `jd` returns `400` with `{ error: "resume and jd are required." }`.
- Missing upload file returns `400`; uploads are limited to 10 MB.
- Missing `spec` on render returns `400`.
- Clean render with remaining placeholders returns `422` with the placeholder list.
- LLM failures include the upstream status and message; unreachable endpoints report the target URL.
- Other unhandled errors return `500` with `{ error }`.

## Extension points

- **New provider** — no backend changes are required if the provider exposes an OpenAI-compatible `/chat/completions` API. Otherwise update the transport in `server/services/llm.js`.
- **Prompt changes** — edit `server/services/prompts.js`; keep the JSON response contracts aligned with the frontend and renderers.
- **Resume schema or styling** — update both the frontend preview and the server renderers so DOCX/PDF output matches the preview.
- **Additional output format** — add a renderer under `server/renderers/` and extend the format selection in the `/api/render` handler and frontend download buttons.
