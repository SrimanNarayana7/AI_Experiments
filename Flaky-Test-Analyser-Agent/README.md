# Flaky Test Analyzer

React + Vite + TypeScript frontend for the **Flaky Test Analyzer** Langflow workflow.
A QA or test engineer uploads two Playwright `result.json` files (Build 1 baseline and
Build 2 comparison), the app sends both to Langflow, and the agent's reliability
analysis is rendered as an enterprise test-reliability dashboard.

```
React UI -> Langflow v2 API -> Flaky Test Analyzer workflow -> AI response -> React dashboard
```

All flakiness logic stays in Langflow. This app only handles upload, validation, API
communication, response normalization, and presentation.

## Features

- Drag-and-drop or browse upload for Build 1 and Build 2 `result.json` files
- Client-side validation: `.json` extension, JSON parse, 10 MB size limit
- Staged analysis progress (preparing, sending, generating) without fake percentages
- Langflow v2 integration: `/api/v2/files` upload + `/api/v2/workflows` run
- Tolerant response parser for the agent's markdown report
- Summary cards, suite health, flaky-test and consistent-failure tables
- Rerun and engineering recommendations
- Collapsible raw AI response with copy button
- Expandable build details with opt-in JSON viewer
- User-safe error handling for network, timeout, HTTP, and workflow failures
- Accessible, responsive enterprise UI

## Architecture

See [docs/architecture.md](docs/architecture.md) for the full design.

```
src/
  components/
    analysis/    Dashboard panels and tables
    common/      Button, StatusBadge, LoadingState, ErrorState, EmptyState
    layout/      Header
    upload/      BuildUploadCard, BuildComparison
  config/        Runtime env configuration
  hooks/         useFlakyTestAnalysis (UI state machine)
  pages/         FlakyTestAnalyzerPage
  services/
    langflow/    client, errors, normalize, response helpers
  test/          Vitest setup
  types/         Shared TypeScript models
  utils/         analysisParser, fileValidation
  App.tsx
  main.tsx
docs/
  architecture.md
  langflow-api.md
  implementation-brief.md
  langflow/
    FlakyTest_AI_Agent.json
```

Data flow:

1. Upload two Playwright `result.json` files.
2. Validate extension, JSON syntax, and size.
3. Upload each build file to Langflow `/api/v2/files/?flow_id=...`.
4. Run `/api/v2/workflows` with `tweaks` that point the two Read File nodes at the
   uploaded files.
5. Normalize `output.text` (or `outputs[*].content`) into a typed result.
6. Render the dashboard, or fall back to the raw AI Analysis panel when the report
   cannot be parsed into structured sections.

## Prerequisites

- Node.js 20+ (built against Node 24)
- npm 10+
- Langflow instance reachable from the dev machine
- The Flaky Test Analyzer flow imported in Langflow

## Installation

```bash
npm install
```

Copy `.env.example` to `.env.local` and set the values for your Langflow instance:

```bash
cp .env.example .env.local
```

## Environment variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_LANGFLOW_API_URL` | Yes | `http://localhost:7860` | Langflow server origin |
| `VITE_LANGFLOW_FLOW_ID` | No | `96d1435f-1a02-40f1-9163-c10e204b1e97` | Workflow id to run |
| `VITE_LANGFLOW_BUILD1_NODE_ID` | No | `File-JuVOQ` | Read File node id for Build 1 |
| `VITE_LANGFLOW_BUILD2_NODE_ID` | No | `File-4pDXa` | Read File node id for Build 2 |
| `VITE_LANGFLOW_API_KEY` | No | — | Browser-safe key, dev/local only |
| `VITE_LANGFLOW_PROXY_URL` | No | — | Secure proxy base URL that forwards to Langflow |
| `VITE_LANGFLOW_TIMEOUT_MS` | No | `120000` | Analysis timeout in milliseconds |

`.env.local` is gitignored. Do not commit real credentials.

## Running the app

```bash
npm run dev        # http://localhost:5177
npm run build      # type-check and build to dist/
npm run preview    # serve the production build
npm run typecheck  # TypeScript checks
npm run test       # Vitest
npm run lint       # ESLint
```

The Vite dev server uses port **5177** with `strictPort: true` so it can run beside the
other projects in this workspace:

| Project | Dev port |
| --- | --- |
| AI-Exception-Explainer | 5173 |
| Bug-Triage-Agent | 5174 |
| Flaky-Test-Analyser-Agent | 5177 |

## Langflow setup

1. Confirm the workflow exists in Langflow and note its flow id.
2. Verify the workflow shape:
   - two **Read File** nodes connected to a **Prompt Template** with `{file1}` / `{file2}`
   - Prompt Template -> Agent -> Chat Output
3. Open the flow JSON in Langflow and check the two Read File node ids. Set
   `VITE_LANGFLOW_BUILD1_NODE_ID` and `VITE_LANGFLOW_BUILD2_NODE_ID` if they differ
   from the defaults.
4. Set `VITE_LANGFLOW_API_URL` to the Langflow origin.
5. If Langflow requires an API key, set `VITE_LANGFLOW_API_KEY` for local development.
   For production, use `VITE_LANGFLOW_PROXY_URL` instead.

The latest exported workflow is stored at
[docs/langflow/FlakyTest_AI_Agent.json](docs/langflow/FlakyTest_AI_Agent.json).

## How the API call works

The client lives in `src/services/langflow/client.ts`. It uses Langflow's v2 API.

### 1. Upload each build result

```
POST {base}/api/v2/files/?flow_id={flowId}
Content-Type: multipart/form-data
x-api-key: $LANGFLOW_API_KEY

file: build1-<stamp>-result.json
```

The response contains the uploaded file path:

```json
{
  "id": "2551cf51-4a01-4cc8-883e-73700bd0f63a",
  "name": "build1-...",
  "path": "user-.../build1-....json",
  "size": 14432
}
```

Files are renamed with `build1-` / `build2-` prefixes so two `result.json` uploads do
not collide.

### 2. Run the workflow

```
POST {base}/api/v2/workflows
Content-Type: application/json
x-api-key: $LANGFLOW_API_KEY

{
  "flow_id": "96d1435f-1a02-40f1-9163-c10e204b1e97",
  "input_value": "Analyze flakiness across these two Playwright builds.",
  "tweaks": {
    "File-JuVOQ": { "path": ["<uploaded build1 path>"] },
    "File-4pDXa": { "path": ["<uploaded build2 path>"] }
  }
}
```

Reference curl for the bare workflow:

```bash
curl -X POST "http://localhost:7860/api/v2/workflows" \
  -H "Content-Type: application/json" \
  -H "x-api-key: $LANGFLOW_API_KEY" \
  -d '{
    "flow_id": "96d1435f-1a02-40f1-9163-c10e204b1e97",
    "input_value": "hello world!"
  }'
```

Without files the Read File nodes fail with `No files to process`, so the app always
uploads files first and passes their paths through `tweaks`.

See [docs/langflow-api.md](docs/langflow-api.md) for the complete request/response
contract, including `mode: stream` and `mode: background` notes.

## Expected Langflow response

The v2 workflow response returns one JSON object. The agent's text answer is exposed at
`output.text`:

```json
{
  "flow_id": "96d1435f-1a02-40f1-9163-c10e204b1e97",
  "session_id": "<session id>",
  "status": "completed",
  "output": {
    "reason": "single",
    "text": "## FLAKY_TESTS ...",
    "source": "ChatOutput-ZWDrm"
  },
  "outputs": {
    "ChatOutput-ZWDrm": {
      "type": "message",
      "display_name": "Chat Output",
      "content": "## FLAKY_TESTS ..."
    }
  },
  "errors": [],
  "has_errors": false
}
```

When `output.text` is null, the app reads the first non-empty `outputs[*].content`.
A failed run still returns HTTP 200 with `status: "failed"` and a populated `errors`
array; the client treats this as an error and shows a user-safe message.

The agent's text report follows these logical sections:

```
FLAKY_TESTS
CONSISTENT_FAILURES
RERUN_RECOMMENDATION
SUMMARY
```

The parser tolerates markdown headings, numbered headings, tables, bullet lists, and
plain `Name - cause` lines. If structured extraction fails, the raw response remains
visible in the **AI Analysis** panel.

## Security

- Never commit `.env.local`, the API key, or other credentials.
- `VITE_*` variables are embedded in the browser bundle at build time.
- Use `VITE_LANGFLOW_API_KEY` only for a local, dev-only Langflow instance.
- For production, deploy a reverse proxy that injects `x-api-key` server-side and set
  `VITE_LANGFLOW_PROXY_URL`. The proxy must support:
  - `POST /api/v2/files/?flow_id=...`
  - `POST /api/v2/workflows`
  - optional `GET /api/v2/files/`
- Error messages shown to users never include stack traces or raw secrets.

## Testing

```bash
npm run test
```

Tests cover JSON file validation, markdown report parsing (tables, bullets, numbered
headings), structured JSON responses, v2 response normalization, failed-run handling,
and malformed responses.

## Troubleshooting CORS

The frontend runs on `http://localhost:5177`; Langflow defaults to
`http://localhost:7860`.

Options:

1. Configure Langflow CORS to allow the frontend origin.
2. Use a Vite dev proxy. Add to `vite.config.ts`:

   ```ts
   server: {
     port: 5177,
     strictPort: true,
     proxy: {
       '/langflow': {
         target: 'http://localhost:7860',
         changeOrigin: true,
         rewrite: (path) => path.replace(/^\/langflow/, ''),
       },
     },
   }
   ```

   Then set `VITE_LANGFLOW_API_URL=/langflow`.
3. Use a reverse proxy in front of Langflow (recommended for production) and set
   `VITE_LANGFLOW_PROXY_URL`.

Do not disable browser security controls to work around CORS.

## Production deployment notes

- Build with `npm run build` and serve `dist/` from a static host.
- Route Langflow requests through a reverse proxy that holds the API key server-side.
- Forward both `/api/v2/files/*` and `/api/v2/workflows` through the proxy.
- Ensure the proxy timeout is at least as long as `VITE_LANGFLOW_TIMEOUT_MS`.
- Confirm the deployed origin is allowed by Langflow CORS or serve both behind the same
  origin.
