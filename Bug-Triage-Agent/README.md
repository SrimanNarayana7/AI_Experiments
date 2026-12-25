# AI Bug Triage

Enterprise AI-powered Jira defect analysis. A React + Vite + TypeScript frontend that calls an existing **Langflow** bug triage workflow (see `docs/langflow-workflow.json`) and renders the triage result in a professional QA engineering dashboard.

The app is intentionally only the **presentation and integration layer** — all Jira fetching, LLM reasoning, severity/priority logic, and root-cause analysis happens inside the Langflow workflow.

## Architecture

```text
React (this app)
  │  POST {base}/api/v1/run/{FLOW_ID}?stream=false
  ▼
Langflow Bug Triage workflow (API Request → Parser → Prompt Template → Agent → Chat Output)
  │
  ▼
Jira + LLM
```

## Features

- **Jira issue input** — enter any defect key (e.g. `KAN-13`, `VWO-24`, `PROJ-123`); validates format and supports Enter to submit
- **Dynamic issue resolution** — the entered key is applied via Langflow `tweaks` so the workflow fetches *that* issue instead of the hardcoded one
- **Enterprise triage dashboard** — severity (S1–S3) and priority (P1–P3) cards with confidence and reasoning, impact-area tags, root-cause analysis (confirmed facts / hypothesis / unknowns / evidence), and triage justification
- **Markdown report parser** — normalizes the workflow's free-form markdown report into the structured `BugTriageResult` model, and also accepts structured JSON, so it tolerates both response shapes the workflow can return
- **Friendly error handling** — clear messages for unavailable service, timeouts, unauthorized/forbidden, invalid responses, and **issue-not-found** (e.g. `KAN-15` → "The Jira issue you entered could not be found…")
- **Dark/light themes** — responsive layout and accessible controls (ARIA live regions, focus states, semantic HTML)

## Prerequisites

- **Node.js 20+** and **npm** (developed on Node 26 / npm 12)
- **Langflow** running and reachable at `VITE_LANGFLOW_BASE_URL` (default `http://localhost:7860`)
- The Bug Triage workflow imported into Langflow with id matching `VITE_LANGFLOW_FLOW_ID`
- A Jira API token configured **inside the Langflow workflow** (never in this repo)

## Getting started

Before starting the app, make sure the Bug Triage workflow is running in Langflow and reachable at `VITE_LANGFLOW_BASE_URL` (default `http://localhost:7860`); otherwise the dashboard shows a service-unavailable error.

If the workflow is not already in Langflow, import it from `docs/langflow-workflow.json`
(UI: **Import Flow**, or `POST /api/v1/flows/upload/`) and set `VITE_LANGFLOW_FLOW_ID` to its id.
The imported flow needs real credentials configured inside Langflow:

- **Jira**: replace the `Authorization` placeholder in the API Request node
- **LLM**: configure a valid API key/base URL for the selected model
- **Langflow auth**: set `VITE_LANGFLOW_API_KEY` (or a proxy) if Langflow requires an API key

```bash
npm install
cp .env.example .env        # then edit as needed
npm run dev                 # http://localhost:5176 (strictPort)
```

> If your shell sets `NODE_ENV=production`, npm skips dev dependencies. Run
> `npm install --include=dev` (or set `NODE_ENV=development`) before building.

The dev server runs on **port 5176** (`strictPort`). Other projects in this repo
use distinct ports so they can run side by side:

| Project | Dev port |
| --- | --- |
| AI-Exception-Explainer | 5173 |
| Bug-Triage-Agent | 5176 |

Production build:

```bash
npm run build
npm run preview
```

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_LANGFLOW_BASE_URL` | `http://localhost:7860` | Langflow server origin |
| `VITE_LANGFLOW_FLOW_ID` | `87edde15-1258-46ec-bed5-f3f66c9d3a33` | Bug Triage workflow id |
| `VITE_LANGFLOW_API_KEY` | unset | Optional browser-safe key (dev/localhost only) |
| `VITE_LANGFLOW_PROXY_URL` | unset | Optional secure proxy that holds the key server-side |

> **Security:** the Langflow API key is a credential. Do **not** ship it in a `VITE_*` variable for a real deployment — `VITE_*` values are embedded in the client bundle. For production, run a minimal proxy that injects `x-api-key` server-side and set `VITE_LANGFLOW_PROXY_URL`. The `VITE_LANGFLOW_API_KEY` path is provided only for localhost/dev Langflow instances explicitly configured for browser-safe auth. Your local `.env` is gitignored; `.env.example` holds placeholders only.

## API contract

`POST {VITE_LANGFLOW_BASE_URL}/api/v1/run/{VITE_LANGFLOW_FLOW_ID}?stream=false`

Headers: `Content-Type: application/json` and, when configured, `x-api-key`.

```json
{
  "output_type": "chat",
  "input_type": "text",
  "input_value": "KAN-13",
  "session_id": "KAN-13-a1b2c3d4",
  "tweaks": {
    "APIRequest-JDMCt": {
      "url_input": "https://srimannaidu7849.atlassian.net/rest/api/3/issue/KAN-1"
    }
  }
}
```

The `tweaks` block is the key to dynamic issues: the workflow's **API Request node hardcodes one Jira URL**, so `input_value` alone only reaches the prompt text. Overriding `APIRequest-JDMCt.url_input` at run time makes Langflow fetch the issue the user actually entered. (If the workflow is re-exported with a different node id, update `API_REQUEST_NODE_ID` in `src/services/langflow/index.ts`.)

The UI never talks to Jira directly and never contains triage logic — it only sends the issue key and renders what Langflow returns.

## Response normalization

`src/services/langflow/normalize.ts` extracts the Agent/Chat Output content from `outputs[].outputs[].results.message.data.text` and supports two shapes:

1. **Structured JSON** (object / JSON string / fenced JSON block)
2. **Markdown triage report** (`src/services/langflow/markdown.ts`) — the format the workflow actually produces, e.g. `# Triage: KAN-13 — <summary>` or `# Triage Analysis — KAN-14`, with `## SEVERITY`, `## PRIORITY`, `## IMPACT_AREAS`, `## ROOT_CAUSE_ANALYSIS`, `## JUSTIFICATION` sections

If Langflow reports the issue cannot be triaged (e.g. *"Issue does not exist or you do not have permission to see it"*), the normalizer throws a `TriageError` with code `ISSUE_NOT_FOUND`, which the UI renders as a friendly warning with a retry action. Missing or malformed data surfaces a meaningful error instead of being silently fabricated.

The normalized model (`src/types/triage.ts`):

```ts
interface BugTriageResult {
  issue_key: string;
  summary: string;
  issue_type?: string;
  status?: string;
  severity: { value: 'S1' | 'S2' | 'S3'; confidence: 'HIGH' | 'MEDIUM' | 'LOW'; reason: string };
  priority: { value: 'P1' | 'P2' | 'P3'; confidence: 'HIGH' | 'MEDIUM' | 'LOW'; reason: string };
  impact_areas: string[];
  root_cause_analysis: { confirmed_facts: string[]; hypothesis: string; unknowns: string[]; evidence_required: string[] };
  triage_justification: string;
}
```

## Project structure

```text
docs/
  prompt.md              Original build specification
  langflow-workflow.json Exported Langflow Bug Triage workflow (sanitized)
src/
  components/
    layout/          App header / footer / main shell
    jira-input/      Issue key input with validation
    triage/          Result header, results composition, justification
    severity/        Severity card
    priority/        Priority card
    impact-areas/    Impact area tags
    root-cause/      Confirmed facts / hypothesis / unknowns / evidence
    loading/         Analysis loading state
    error/           Error card with retry
    empty-state/     Pre-analysis empty state
    icons.tsx        Inline SVG icons
  pages/Dashboard/   Main dashboard page
  services/langflow/ API service (request, errors, markdown parser, normalization)
  styles/            Global CSS (themes, layout, components)
  types/triage.ts    Strict typed models
  utils/             Validation + Langflow response helpers
  config/            Runtime configuration from env vars
```

Supporting files at repo root: `index.html`, `vite.config.ts`, `eslint.config.js`,
`tsconfig*.json`, `.prettierrc.json`, `.env.example`.

## Documentation

- `docs/prompt.md` — original requirements specification for the frontend
- `docs/langflow-workflow.json` — sanitized export of the Langflow workflow (API Request → Parser → Prompt Template → Agent → Chat Output)

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| "Unable to reach the Langflow service" | Langflow not running or wrong URL | Start Langflow, verify `curl http://localhost:7860/health`, check `VITE_LANGFLOW_BASE_URL` |
| 401 / 403 error | API key missing or rejected | Provide a browser-safe key locally or configure `VITE_LANGFLOW_PROXY_URL` |
| "Jira issue could not be found" | Invalid key or missing Jira access in workflow | Confirm the key exists and the Jira token inside Langflow can read it |
| `tsc` / `vite` not found | `NODE_ENV=production` skipped dev deps | `npm install --include=dev` |
| Port 5176 already in use | Another dev server running | Stop it; port is strict by design |

## Security notes

- The exported `docs/langflow-workflow.json` previously contained a live Jira Basic auth token in the API Request headers; it has been **replaced with a placeholder** in this repo. Rotate that token in Jira if it was ever exposed, and re-enter the real credential only in your local Langflow instance (never commit it).
- Do not commit `.env` (gitignored). Keep only placeholders in `.env.example`.

## Scripts

- `npm run dev` — start the Vite dev server on port 5176
- `npm run build` — typecheck (`tsc -b`) + production build
- `npm run lint` — ESLint
- `npm run typecheck` — TypeScript check only
- `npm run preview` — preview the production build