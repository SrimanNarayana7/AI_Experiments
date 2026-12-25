# API Code Generator Agent — Swagger Assistant

Turn an OpenAPI or Swagger contract into a measurable, comprehensive, runnable API test project.

The system combines deterministic QA logic (spec parsing, `$ref` resolution, scenario generation, coverage analysis) with an optional LLM path (DeepSeek V4 Flash via LangFlow) for framework-specific code generation.

## What it does

- Accepts OpenAPI 3.x and Swagger 2.0 specifications as JSON or YAML, including `.yml` files.
- Ingests specifications through file upload or URL.
- Resolves local, nested, and remote `$ref` values and normalizes the contract into a compact manifest.
- Deterministically generates contract-driven test scenarios: happy paths, documented responses, missing required fields, boundary values, invalid types, enums, and authentication cases.
- Generates runnable projects for Playwright, REST Assured, Karate, and Supertest.
- Produces a coverage report that never overstates results.
- Stores uploads and generated projects on the local filesystem and exposes statistics, project history, and ZIP downloads.

## Architecture

```text
React (Vite + TypeScript)          port 5175
   -> Fastify backend (TypeScript)  port 4000
        -> Deterministic parser, scenario generator, coverage, and code generators
        -> Local filesystem storage (uploads + generated projects)
        -> Optional: LangFlow -> DeepSeek V4 Flash
        -> Optional: PostgreSQL via Prisma schema (not required for the current filesystem-backed routes)
```

## Project structure

```text
API-Code-Generator-Agent/
├── README.md
├── .gitignore
├── docker-compose.yml             # Optional PostgreSQL 16 service for Prisma
├── start.ps1                      # Starts DB (if Docker is running), backend, and frontend
├── stop.ps1                       # Stops backend, frontend, and Docker database
├── package.json                   # Root E2E test dependencies and scripts
├── package-lock.json
├── playwright.config.ts           # E2E config, base URL http://localhost:5175
├── backend/                       # Fastify + TypeScript API (port 4000)
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── eslint.config.js
│   ├── vitest.config.ts
│   ├── prisma.config.ts
│   └── src/
│       ├── index.ts               # Fastify bootstrap, plugins, CORS, rate limiting
│       ├── config.ts              # Environment configuration and defaults
│       ├── routes.ts              # /api/health, specs, projects, stats routes
│       ├── routes.test.ts
│       ├── storage.ts             # Runtime uploads and generated project directories
│       ├── db.ts                  # Prisma client scaffold
│       ├── parser/                # OpenAPI/Swagger parsing and $ref resolution
│       ├── scenarios/             # Deterministic test scenario generation + validation
│       ├── coverage/              # Coverage computation
│       ├── generators/            # Playwright, REST Assured, Karate, Supertest generators
│       ├── assembly/              # Project tree assembly and ZIP packaging
│       ├── services/              # Shared route helpers and framework validation
│       └── langflow/              # Optional LangFlow client, generation, and validation
├── frontend/                      # React 19 + Vite + TypeScript + Tailwind (port 5175)
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts             # Port 5175, strict port, proxies /api -> localhost:4000
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── tsconfig.app.json
│   ├── tsconfig.node.json
│   ├── tsconfig.json
│   ├── eslint.config.js
│   └── src/
│       ├── main.tsx               # React entry point
│       ├── App.tsx                # Layout, navigation, theme toggle, routes
│       ├── theme.tsx              # Light/dark theme provider
│       ├── pages/                 # Dashboard, Generate, Projects, History, Settings
│       ├── hooks/useProjects.ts   # Project data hook
│       ├── services/api.ts        # Fetch wrappers for backend endpoints
│       ├── types.ts               # Shared response and framework types
│       ├── index.css              # Tailwind base styles
│       └── vite-env.d.ts
├── prisma/
│   └── schema.prisma              # Optional PostgreSQL data model
├── langflow/
│   └── api-code-generator-agent.json  # Importable LangFlow workflow
├── docs/
│   └── implementation-plan.md     # Full implementation plan and design notes
├── tests/
│   └── e2e/
│       └── generate.spec.ts       # Playwright end-to-end generation test
└── storage/                       # Runtime uploads and generated projects (gitignored contents)
```

## Prerequisites

- **Node.js 20 or newer** and **npm** (verified with Node 26, npm 12).
- **A modern browser** for the web UI.
- **Optional: Docker Desktop** — used only by `docker-compose.yml` to run PostgreSQL 16 for the Prisma schema. The current API routes are filesystem-backed and run without PostgreSQL.
- **Optional: LangFlow Desktop 1.11.x** — for the LLM-assisted workflow JSON in `langflow/`. Deterministic generation works without LangFlow.

No `.env` files are required for local development; defaults are built in. Copy `backend/.env.example` to `backend/.env` or `frontend/.env.example` to `frontend/.env` only when overriding defaults.

## Install

First-time dependency installation from the project root:

```powershell
cd backend
npm install
cd ..
cd frontend
npm install
```

Optional Prisma database setup (only when using PostgreSQL):

```powershell
cd backend
npx prisma generate
npx prisma db push
cd ..
docker compose up -d db
```

## Run

### One-shot start (PowerShell)

From the project root:

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

This starts PostgreSQL when the Docker daemon is available, then starts the backend and frontend in separate minimized windows. If Docker is not running it prints a warning and continues, because the backend storage is filesystem-based.

Stop everything with:

```powershell
powershell -ExecutionPolicy Bypass -File .\stop.ps1
```

### Manual start (two terminals)

Backend (terminal 1):

```powershell
cd backend
npm run dev
```

Backend URL: http://localhost:4000 — health check: http://localhost:4000/api/health

Frontend (terminal 2):

```powershell
cd frontend
npm run dev
```

Frontend URL: http://localhost:5175

The Vite dev server runs on port **5175** with a strict port setting and proxies `/api` requests to `http://localhost:4000`.

### Production build

```powershell
cd backend
npm run build
npm start

cd frontend
npm run build
```

## Configuration

### Backend environment variables

See `backend/.env.example`.

| Variable | Default | Description |
|---|---|---|
| `PORT` | `4000` | Fastify HTTP server port |
| `FRONTEND_URL` | `http://localhost:5175` | Allowed CORS origin for the frontend |
| `STORAGE_PATH` | `../storage` | Root directory for uploads and generated projects |
| `MAX_UPLOAD_SIZE` | `5242880` (5 MB) | Maximum request and upload size in bytes |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/api_code_generator` | Prisma database URL (optional) |
| `LANGFLOW_BASE_URL` | `http://localhost:7860` | LangFlow server URL |
| `LANGFLOW_FLOW_ID` | empty | LangFlow flow identifier |
| `LANGFLOW_API_KEY` | empty | LangFlow API key |
| `LANGFLOW_TIMEOUT_MS` | `120000` | LangFlow request timeout |

### Frontend environment variables

See `frontend/.env.example`.

| Variable | Default | Description |
|---|---|---|
| `VITE_API_BASE_URL` | empty | Overrides the API base URL. Leave empty to use the Vite `/api` proxy to port 4000. |

## Use the web app

1. Open http://localhost:5175.
2. Go to **Generate Tests**.
3. Select a framework: Playwright API, REST Assured, Karate, or Supertest.
4. Upload an OpenAPI/Swagger `.json`, `.yaml`, or `.yml` file, or paste a specification URL.
5. Optionally set an API base URL and additional instructions.
6. Click **Analyze Specification** to preview endpoints, scenario summary, and coverage.
7. Click **Generate Tests** to produce the runnable project.
8. Download the generated project ZIP. Generated projects appear under **Projects** and **History**; **Dashboard** shows aggregate statistics.

## Generated Playwright project

Playwright output follows TypeScript project conventions:

```text
api-tests/
├── package.json                  # test / typecheck / lint / format scripts
├── tsconfig.json
├── eslint.config.mjs
├── .prettierrc.json
├── .gitignore
├── playwright.config.ts          # baseURL + auth headers from environment
├── config/env.ts                 # typed environment configuration
├── types/api.ts                  # TypeScript models derived from the contract
├── lib/api/<tag>.client.ts       # typed API client per resource
├── lib/factories/<tag>.factory.ts # schema-driven test data factories
├── tests/<tag>.spec.ts           # one spec per resource/tag
├── .env.example
└── README.md
```

Generated tests:

- use one import block per file;
- read the base URL from Playwright config and never hardcode URLs;
- substitute every `{param}` path placeholder with a contract-derived value;
- send valid request bodies built from the contract schema using examples, defaults, and enums first;
- assert documented status codes instead of hardcoded 200s;
- validate response body shapes against the documented schema;
- handle authentication through environment variables and skip tests that require unconfigured credentials;
- include negative tests from the deterministic scenario matrix;
- clean up created resources when the contract supports deletion.

Generated projects compile cleanly (`tsc --noEmit`) and pass `eslint .` out of the box.

## API reference

Base URL: http://localhost:4000

| Method | Path | Request | Response |
|---|---|---|---|
| `GET` | `/api/health` | — | `{ "status": "ok" }` |
| `POST` | `/api/specs/parse` | `multipart/form-data` with `file`, `url`, `baseUrl`; or JSON body | Parsed summary: title, version, format, endpoints, scenarios, coverage, validation errors |
| `POST` | `/api/specs/generate` | `multipart/form-data` with `framework`, `file`/`url`, `baseUrl`, `additionalInstructions`; or JSON body | Project id, framework, project name, scenario count, coverage, generated files, ZIP download URL |
| `GET` | `/api/projects` | — | `{ projects: [...] }` |
| `GET` | `/api/projects/:id/download` | — | ZIP binary attachment |
| `GET` | `/api/stats` | — | Aggregate statistics and recent project history |

Error responses use `{ "message": "..." }` with appropriate status codes: `400` for missing spec or unsupported framework, `422` for invalid or unfetchable specifications, and `500` for unexpected errors.

## LangFlow workflow

Import `langflow/api-code-generator-agent.json` into LangFlow Desktop 1.11.x. The workflow is optional; the backend generates projects deterministically without it.

The workflow contains:

1. `OpenAPI Spec Parser` (custom component) — reads a URL or uploaded file, parses JSON/YAML, and emits a normalized manifest.
2. `Prompt Template` — injects the manifest and task.
3. `Agent` (DeepSeek V4 Flash) — generates framework-specific code as structured JSON.
4. `Write File` — persists the generated project.
5. `Chat Output` — returns the result to the Playground.

## Testing and quality checks

Backend:

```powershell
cd backend
npm test          # unit and route tests (Vitest)
npm run lint
npm run typecheck
npm run build
```

Frontend:

```powershell
cd frontend
npm run lint
npm run typecheck
npm run build
```

Root E2E test (services must be running; installs root dependencies once):

```powershell
npm install
npm run test:e2e
```

## Verification checklist

The system is verified against:

1. Petstore URL generation (`framework=playwright`, `spec=https://petstore.swagger.io/v2/swagger.json`).
2. Uploaded YAML with `$ref` resolution.
3. REST Assured, Karate, and Supertest project generation.
4. Missing-input and invalid-spec error handling.
5. Incomplete coverage reporting.

## Troubleshooting

| Problem | Fix |
|---|---|
| Frontend port 5175 already in use | Free the port or change `server.port` in `frontend/vite.config.ts` and `FRONTEND_URL` in the backend configuration to match |
| Backend port 4000 already in use | Set `PORT` in `backend/.env` and update the proxy target in `frontend/vite.config.ts` |
| `start.ps1` says PostgreSQL skipped | Expected when Docker Desktop is not running; the backend starts normally with filesystem storage |
| Specification URL parse fails | Confirm the URL is publicly reachable and returns a JSON/YAML OpenAPI document; upload the file instead |
| Upload rejected with 413 or 400 | Keep uploads under 5 MB or increase `MAX_UPLOAD_SIZE` |
| CORS error from frontend | Ensure the backend `FRONTEND_URL` matches the frontend origin (`http://localhost:5175`) |
| `npm run dev` fails on missing scripts | Run `npm install` inside `backend/` and `frontend/` separately |

## Documentation

See `docs/implementation-plan.md` for the full implementation plan, design rationale, and data model. See `langflow/` for the optional LLM workflow.
