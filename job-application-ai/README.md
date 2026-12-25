# Job Application AI Copilot

An AI-powered job application management platform: track applications on a Kanban board, analyze job descriptions against a Master Resume, generate truthful company-specific resume versions with stability scoring and PDF output, and review analytics across the whole pipeline.

```text
MASTER RESUME + JOB DESCRIPTION + COMPANY + ROLE
        -> AI ANALYSIS -> SKILL MATCHING -> SCORE -> OPTIMIZE -> VALIDATE -> PDF -> JOB TRACKER
```

## Table of contents

- [Features](#features)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Database](#database)
- [Running the app](#running-the-app)
- [Docker deployment](#docker-deployment)
- [AI workflow and scoring](#ai-workflow-and-scoring)
- [API reference](#api-reference)
- [Frontend overview](#frontend-overview)
- [Testing and quality checks](#testing-and-quality-checks)
- [Useful scripts](#useful-scripts)
- [Troubleshooting](#troubleshooting)
- [Documentation](#documentation)

## Features

- **Dashboard** — KPI cards (total jobs, saved, applied, interviews, offers, average match score), application and score trends, status distribution, score distribution, applications over time, recent jobs, upcoming interviews, and recent documents.
- **Job tracker** — Kanban board across `BACKLOG`, `SAVED`, `APPLIED`, `RECRUITER_SCREEN`, `TECHNICAL_INTERVIEW`, `FINAL_INTERVIEW`, `OFFER`, `REJECTED` with drag-and-drop status persistence, search, filters, sorting, and compact job cards (match score, ATS readiness, priority, top skills, latest resume version).
- **Add Job** — company, title, URL, location, employment type, salary, priority, job description; paste or upload PDF/DOCX job descriptions.
- **JD analysis** — DeepSeek extracts required and preferred skills, responsibilities, qualifications, keywords, role summary, and experience level.
- **Master Resume** — upload PDF/DOCX (with text extraction), replace, preview, download, delete, or paste text. Stored under `storage/resumes/master/` with collision-free names; replacement commits the DB record before cleaning up the old file. DOCX previews render a real PDF.
- **Resume analysis and matching** — matched, partial, and missing skills with resume evidence; deterministic scoring in the backend (no LLM arithmetic).
- **Tailored resume generation** — truthful optimization using only evidence from the Master Resume, versioned per job, with before/after score improvement, integrity validation, ATS-safe PDF generation, and version history.
- **Resume Library** — dedicated master resume and company resume browser with search, company/role/version/type filters, sorting (newest, oldest, highest/lowest score), preview, download, make current, and compare.
- **Resume version comparison and timeline** — structured before/after diffs (added/removed/changed) and an audit trail of JD analysis, generation, downloads, and status changes.
- **Analytics** — response, interview, and offer rates, average resume score, best resume version, most requested skills, and most common missing skills.
- **Settings** — theme (Light/Dark/System with persistence and no flash), AI target score, PDF/storage preferences.
- **UX** — collapsible sidebar, responsive mobile drawer, global search/command palette (Ctrl/Cmd+K), toast notifications, confirmation dialogs, loading/empty/error states, accessible dialogs and controls, light/dark/system themes.
- **Security** — Helmet, CORS restricted to the frontend origin, rate limiting, Zod request validation, upload size/MIME/extension validation, filename sanitization, server-side secrets only.

## Architecture

```text
React 18 + Vite + TypeScript UI (dev :5179)
        |
        | REST / JSON (Vite proxies /api -> :3001)
        v
Fastify + TypeScript API (:3001)
        |
        +--> Prisma ORM --> PostgreSQL (:5432)
        |
        +--> AIResumeService -> DeepSeekResumeService -> DeepSeek API
        |       JD analysis, resume analysis, matching, optimization, validation
        |
        +--> PDFService (pdf-lib, deterministic ATS-safe PDF)
        |
        +--> LocalStorageService (storage/resumes, abstracted for future S3)
        |
        v
PostgreSQL: jobs, analyses, skill matches, resume versions, timelines, notes, master resumes
```

Monorepo with npm workspaces:

- `apps/web` — React frontend
- `apps/api` — Fastify backend
- `packages/shared` — shared Zod schemas, TypeScript types, and API contracts

AI orchestration lives entirely in the backend. DeepSeek API keys never reach the frontend.

## Project structure

```text
job-application-ai/
├── README.md
├── .env.example
├── .gitignore
├── .dockerignore
├── .eslintrc.json
├── .prettierrc
├── package.json               # Root workspace config and scripts
├── playwright.config.ts       # E2E config (base URL http://localhost:5173 by default)
├── docker-compose.yml         # PostgreSQL, migrate, api, web
├── tsconfig.json
├── .github/
│   └── workflows/ci.yml       # Lint, format, typecheck, migrate, tests, builds
├── apps/
│   ├── api/                   # Fastify + TypeScript backend (port 3001)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── vitest.config.ts
│   │   ├── Dockerfile
│   │   ├── test.mjs
│   │   └── src/
│   │       ├── index.ts       # Server bootstrap and graceful shutdown
│   │       ├── app.ts         # Fastify plugins, routes, middleware
│   │       ├── config.ts      # envalid environment validation
│   │       ├── logger.ts
│   │       ├── prisma.ts
│   │       ├── routes/        # health, jobs, resumes, resumeVersions, analytics
│   │       ├── services/
│   │       │   ├── ai/        # DeepSeekClient, DeepSeekResumeService, prompts, schemas
│   │       │   ├── jobs/      # JobService, ResumeService, AnalysisService, TimelineService
│   │       │   ├── pdf/       # PDFService (pdf-lib)
│   │       │   └── storage/   # LocalStorageService abstraction
│   │       ├── middleware/    # errorHandler, requestLogger, rateLimiter
│   │       ├── utils/         # scoring, documentExtraction, resumeUpload, fileHelpers
│   │       └── types/         # local type shims
│   └── web/                   # React 18 + Vite + TypeScript + Tailwind frontend (dev port 5179)
│       ├── package.json
│       ├── index.html
│       ├── vite.config.js     # Port 5179, proxies /api -> http://localhost:3001
│       ├── build.mjs
│       ├── test.mjs
│       ├── Dockerfile
│       ├── nginx.conf
│       └── src/
│           ├── main.tsx
│           ├── App.tsx        # Routes: /, /jobs, /jobs/:id, /resume, /resume-library, /analytics, /settings
│           ├── pages/         # Dashboard, Jobs, JobDetails, Resume, Analytics, Settings
│           ├── components/    # ui, layout, analysis, resume, common
│           ├── hooks/         # useJobs, useResume, useAnalytics
│           ├── services/      # api.ts
│           └── context/       # app-context
├── packages/
│   └── shared/                # Shared Zod schemas and types (@repo/shared)
├── prisma/
│   ├── schema.prisma          # PostgreSQL schema
│   ├── seed.ts
│   └── migrations/
├── scripts/
│   ├── tsx-runner.mjs         # TSX runner used for API dev and Prisma seed
│   └── try-db.cjs
├── tests/
│   └── e2e/                   # Playwright specs and resume fixtures
└── docs/                      # Planning and design documents
    ├── README.md
    ├── implementation-prompt.md
    ├── enhancement-prompt.md
    └── production-plan.md
```

## Prerequisites

| Requirement | Version / Notes |
|---|---|
| Node.js | 20 or newer (root `engines` enforces `>=20`) |
| npm | ships with Node |
| PostgreSQL | 15+ (local install, or Docker Compose service) |
| Docker | Optional — required for `docker compose` deployment or the containerized Postgres |
| DeepSeek API key | Required for JD analysis, resume analysis, matching, and resume generation |

No LangFlow is used. The backend calls the DeepSeek API directly.

> Note: this environment's npm may have `omit=dev` configured. If `tsc`/`vite`/`tsx` scripts are missing after install, run `npm install --include=dev`.

## Quick start

### 1. Install dependencies

From the repository root:

```powershell
npm install --include=dev
```

### 2. Start PostgreSQL

Using Docker (only the database service):

```powershell
docker compose up -d postgres
```

Or use a locally installed PostgreSQL matching the values in `.env`:

```text
DATABASE_URL=postgresql://jobappai:jobappai@localhost:5432/jobappai
```

### 3. Create the root `.env`

Copy `.env.example` to `.env` and fill in the values (see [Configuration](#configuration)). At minimum set `DATABASE_URL` and `DEEPSEEK_API_KEY`.

### 4. Generate the Prisma client and apply migrations

```powershell
npm run db:generate
npm run db:migrate
```

Seed starter data (optional):

```powershell
npm run db:seed
```

### 5. Start the app

```powershell
npm run dev
```

This starts:

- API at `http://localhost:3001` — health check: `http://localhost:3001/health`
- Web app at `http://localhost:5179` (the next available Vite port if 5179 is occupied)

If PowerShell blocks npm scripts on Windows, run the same commands via Command Prompt:

```powershell
cmd /c npm install --include=dev
cmd /c npm run db:migrate
cmd /c npm run dev
```

## Configuration

The API reads environment variables from the repository root `.env` (it also checks `apps/.env` and `apps/api/.env`). See `.env.example`:

| Variable | Default | Description |
|---|---|---|
| `NODE_ENV` | `development` | `development` \| `test` \| `production` |
| `PORT` | `3001` | API HTTP port |
| `FRONTEND_URL` | `http://localhost:5179` | Allowed CORS origin and frontend URL (Docker Compose overrides this to `http://localhost:5173`) |
| `DATABASE_URL` | — (required) | PostgreSQL connection string |
| `DEEPSEEK_API_KEY` | empty | DeepSeek API key (server-side only) |
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com` | DeepSeek API base URL |
| `DEEPSEEK_MODEL` | `deepseek-v4-flash` | Model name sent to the API (use the model available on your DeepSeek account, e.g. `deepseek-chat`) |
| `TARGET_RESUME_SCORE` | `85` | Target internal match score for optimization |
| `STORAGE_PATH` | `./storage` | Root for uploaded/generated resume files |
| `MAX_UPLOAD_SIZE` | `10485760` (10 MB) | Max request/upload size in bytes |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate limit window in milliseconds |
| `RATE_LIMIT_MAX` | `100` | Max requests per window |

Frontend: `VITE_API_URL` is optional. Leave it empty to use the Vite `/api` proxy to `http://localhost:3001`.

## Database

PostgreSQL via Prisma. Models:

| Model | Purpose |
|---|---|
| `User` | Minimal user record |
| `MasterResume` | Master resume content, raw/extracted text, uploaded file metadata, storage path, active flag |
| `Job` | Company, title, URL, location, employment type, salary, priority, status, description, score, ATS score |
| `JobAnalysis` | Extracted JD fields: required/preferred skills, responsibilities, qualifications, keywords, role summary, experience level |
| `SkillMatch` | Matched/partial/missing skill status with evidence |
| `ResumeVersion` | Per-job version number, content, optimized content, score, ATS score, score breakdown, change summary, PDF path, current flag |
| `TimelineEvent` | Audit events for job creation, status movements, analysis, resume generation, notes, interviews, offers, rejection |
| `Note` | Free-form job notes |

Migrations live in `prisma/migrations/`. Useful commands:

```powershell
npm run db:generate   # prisma generate
npm run db:migrate    # prisma migrate dev
npm run db:studio     # Prisma Studio
npm run db:seed       # seed script
```

## Running the app

### Local development

```powershell
npm run dev          # API (:3001) + web (:5179)
npm run dev:api      # API only
npm run dev:web      # web only
```

### Production build

```powershell
npm run build        # build all workspaces
cd apps/api && npm start
```

The web build outputs `apps/web/dist`; the API builds to `apps/api/dist`.

## Docker deployment

Run the entire stack (PostgreSQL, migrations + seed, API, and web) with Docker:

```powershell
docker compose up --build -d
```

Services:

| Service | Purpose | Host port |
|---|---|---|
| `postgres` | PostgreSQL 15 with healthcheck | `5432` |
| `migrate` | One-shot: `prisma migrate deploy` then seeds; exits `0` | — |
| `api` | Fastify API; waits for Postgres + migration | `3001` |
| `web` | nginx-served React app; proxies `/api` to the API container | `5173` |

Before the first run, ensure the root `.env` has `DEEPSEEK_API_KEY` and any overrides — Compose reads it for the API container. Uploaded files are bind-mounted from `./storage`; Postgres data lives in the `postgres_data` volume.

Useful commands:

```powershell
docker compose ps
docker compose logs -f migrate
docker compose logs -f api
docker compose stop          # stop containers
docker compose down          # remove containers, keep DB volume
docker compose down -v       # remove containers and DB volume (re-migrates next up)
```

## AI workflow and scoring

The backend owns the AI orchestration (`AIResumeService` → `DeepSeekResumeService` → `DeepSeekClient`). The client has a 60s timeout, retry with exponential backoff (max 3), and a circuit breaker after consecutive failures. All LLM responses are validated with Zod schemas.

### Workflow

1. **JD analysis** — extract required and preferred skills, responsibilities, qualifications, keywords, role summary, experience level.
2. **Resume analysis** — extract skills, experiences, education, certifications, and summary from the Master Resume.
3. **Requirement matching** — matched, partial, and missing skills with resume evidence, experience gaps, and keyword coverage.
4. **Deterministic scoring** — computed in TypeScript from the match results, not by the LLM.
5. **Optimization loop** — if score < `TARGET_RESUME_SCORE`, rewrite/reorder using only evidence present in the Master Resume; up to the configured iteration limit.
6. **Integrity validation** — checks for fabricated or unsupported claims.
7. **Final output** — persisted resume version, structured score breakdown, and deterministic ATS-safe PDF.

The Master Resume is the source of truth: the AI may reorder, reword, and emphasize existing evidence, but must never invent skills, projects, certifications, experience, metrics, dates, or companies. If the target cannot be reached truthfully, the highest defensible score is returned as `BELOW_TARGET`.

### Internal score breakdown (0–100)

| Dimension | Weight |
|---|---|
| Required skills match | 30 |
| Preferred skills match | 15 |
| Role alignment | 10 |
| Experience alignment | 15 |
| Domain/responsibility alignment | 10 |
| Keyword coverage | 10 |
| ATS readability | 10 |

Thresholds: `<60` Poor, `60–74` Needs Improvement, `75–84` Good, `85–94` Excellent, `95–100` Outstanding. The UI labels this as an internal resume-to-JD match score, not a vendor ATS score.

### PDF generation

`PDFService` uses `pdf-lib` with Helvetica/Helvetica Bold, single column, standard headings, selectable text, consistent margins, no graphics or icons. Generated filenames follow `Company_JobTitle_Resume_vN.pdf` with sanitization.

## API reference

Base URL: `http://localhost:3001`

### Health

| Method | Path | Response |
|---|---|---|
| `GET` | `/health` | `{ "success": true, "status": "ok", "timestamp": "..." }` |

### Jobs (`/api/jobs`)

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/jobs` | Create job |
| `GET` | `/api/jobs` | List jobs (`status`, `company`, `priority`, `search`, `sortBy`, `sortOrder`) |
| `GET` | `/api/jobs/:id` | Get job details |
| `PUT` | `/api/jobs/:id` | Update job |
| `DELETE` | `/api/jobs/:id` | Delete job |
| `PATCH` | `/api/jobs/:id/status` | Update status (Kanban drag/drop) |
| `POST` | `/api/jobs/:id/analyze` | Analyze job description (DeepSeek) |
| `POST` | `/api/jobs/:id/analyze-resume` | Compare active Master Resume to the job |
| `POST` | `/api/jobs/:id/generate-resume` | Generate optimized resume version + PDF |
| `GET` | `/api/jobs/:id/resume-versions` | List resume versions for the job |
| `POST` | `/api/jobs/:id/timeline` | Add timeline event |
| `GET` | `/api/jobs/:id/timeline` | List timeline events |
| `POST` | `/api/jobs/:id/notes` | Add note |
| `GET` | `/api/jobs/:id/notes` | List notes |

### Resumes (`/api/resumes`)

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/resumes` | Create master resume from pasted text |
| `POST` | `/api/resumes/upload` | Upload master resume (PDF/DOCX, multipart `file`) |
| `GET` | `/api/resumes` | List master resumes |
| `GET` | `/api/resumes/library` | Resume Library (master + company resumes, filters/sort) |
| `GET` | `/api/resumes/active` | Get active master resume |
| `GET` | `/api/resumes/:id` | Get master resume |
| `GET` | `/api/resumes/:id/download` | Download stored file (or generated PDF fallback) |
| `GET` | `/api/resumes/:id/preview` | Inline PDF preview |
| `DELETE` | `/api/resumes/:id` | Delete master resume and stored file |
| `POST` | `/api/resumes/:id/replace` | Replace master resume file |
| `PUT` | `/api/resumes/:id` | Update master resume fields |

### Resume versions (`/api/resume-versions`)

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/resume-versions/:id` | Get resume version |
| `POST` | `/api/resume-versions/:id/generate-pdf` | Regenerate PDF |
| `GET` | `/api/resume-versions/:id/pdf` | Download PDF |
| `GET` | `/api/resume-versions/:id/download` | Download PDF |
| `GET` | `/api/resume-versions/:id/preview` | Inline PDF preview |
| `POST` | `/api/resume-versions/:id/make-current` | Set current version |

### Analytics (`/api/analytics`)

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/analytics/dashboard` | Dashboard KPIs, status/score distributions, trends, recent jobs, upcoming interviews |

Responses follow `{ "success": boolean, "data"?: ..., "error"?: string, "message"?: string }`. Errors are centralized; stack traces are not exposed.

## Frontend overview

Routes:

- `/` — **Dashboard**: KPI cards with trends, charts, recent jobs, upcoming interviews, recent documents, quick actions.
- `/jobs` — **Jobs**: Kanban board with drag-and-drop, search, filters (company/status/priority/score), sorting, job cards.
- `/jobs/:id` — **Job Details**: header, match/ATS score cards, actions (analyze JD, generate resume, view/download resume, move status), tabs for overview, JD analysis, resume analysis, resume versions, timeline, notes.
- `/resume` and `/resume-library` — **Resume / Library**: master resume upload/view/download/replace/delete, company resumes, filters, sorting, version comparison, preview.
- `/analytics` — **Analytics**: conversion rates, score distribution, most requested and missing skills.
- `/settings` — **Settings**: theme (Light/Dark/System), AI target score/model, PDF/storage/application preferences.

Shared UI: collapsible sidebar, responsive mobile drawer, top bar with global search/command palette (Ctrl/Cmd+K), theme toggle, notifications, toasts, confirmation dialogs, loading/empty/error states.

## Testing and quality checks

```powershell
npm run typecheck     # TypeScript across workspaces
npm test              # Unit/API tests across workspaces (Vitest)
npm run lint          # ESLint
npm run format:check  # Prettier check
npm run build         # Build all workspaces
```

CI (`.github/workflows/ci.yml`) runs lint, format check, typecheck, `prisma migrate deploy`, tests, and both builds against a PostgreSQL service container.

### End-to-end tests

The Playwright suite in `tests/e2e/` targets `http://localhost:5173` by default (`WEB_URL` overrides it). Start the app (typically via `docker compose up --build -d`), then:

```powershell
npx playwright test --reporter=list
npx playwright test tests/e2e/resume.spec.ts --reporter=list
```

Fixtures live in `tests/e2e/fixtures/` (`resume.pdf`, `resume.docx`). The resume suite covers upload, replace, reload persistence, PDF preview, download, and restoration for both PDF and DOCX. The suite shares the configured database and storage, creating only throwaway records and restoring the original active master afterward.

For the local Vite dev server on `:5179`, point Playwright at it:

```powershell
$env:WEB_URL = "http://localhost:5179"; npx playwright test --reporter=list
```

## Useful scripts

```powershell
npm run dev            # Start web + API
npm run dev:api        # API only
npm run dev:web        # Web only
npm run build          # Build all workspaces
npm test               # Run all tests
npm run typecheck      # TypeScript checks
npm run lint           # ESLint
npm run lint:fix       # ESLint autofix
npm run format         # Prettier write
npm run format:check   # Prettier check
npm run db:generate    # Prisma generate
npm run db:migrate     # Prisma migrate dev
npm run db:studio      # Prisma Studio
npm run db:seed        # Seed database
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| `DATABASE_URL` missing error on API start | Create root `.env` from `.env.example` and set `DATABASE_URL` |
| API fails to connect to Postgres | Start PostgreSQL (`docker compose up -d postgres`) and confirm port `5432` is listening |
| `DEEPSEEK_API_KEY is not configured` | Set `DEEPSEEK_API_KEY` in root `.env` |
| DeepSeek HTTP 400 / model not found | Set `DEEPSEEK_MODEL` to a model your account supports (e.g. `deepseek-chat`) |
| `tsc`/`vite`/`tsx` not recognized after install | npm is configured with `omit=dev`; run `npm install --include=dev` |
| Port `5179` already in use | Vite picks the next port; set `WEB_URL` for Playwright or free the port |
| CORS error from frontend | Ensure `FRONTEND_URL` in `.env` matches the frontend origin (`http://localhost:5179` in dev, `http://localhost:5173` under Docker) |
| Docker daemon not reachable | Start Docker Desktop (or start the Docker engine) before `docker compose` commands |
| Prisma client missing | Run `npm run db:generate` |
| Logged-in DB state after model change | Run `npm run db:migrate` to apply new migrations |

## Documentation

- [docs/README.md](docs/README.md) — index of design and planning documents.
- [docs/implementation-prompt.md](docs/implementation-prompt.md) — original product build specification.
- [docs/enhancement-prompt.md](docs/enhancement-prompt.md) — enhancement brief for themes, Resume Library, and UX polish.
- [docs/production-plan.md](docs/production-plan.md) — production implementation plan and architecture rationale.
