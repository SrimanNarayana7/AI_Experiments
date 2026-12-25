# Architecture

## System boundary

```
+------------------+        +-----------------------+        +------------------+
| React frontend   |  HTTP  | Langflow v2 API       |  graph | Flaky Test       |
| (upload + render)| -----> | /api/v2/files         | -----> | Analyzer workflow|
|                  | <----- | /api/v2/workflows     | <----- | (LLM analysis)   |
+------------------+        +-----------------------+        +------------------+
```

React owns:

- file selection, drag and drop, remove/replace
- JSON validation and size checks
- multipart upload to `/api/v2/files`
- workflow request construction with `tweaks`
- loading, staged progress, error states
- response normalization and dashboard rendering

Langflow owns:

- the prompt template and agent instructions
- AI reasoning and flaky/consistent-failure classification
- root-cause hypotheses and rerun recommendations
- suite summary

## Frontend modules

| Path | Responsibility |
| --- | --- |
| `src/config/env.ts` | Reads `VITE_*` env vars and exposes typed `LangflowConfig` |
| `src/services/langflow/client.ts` | Uploads build files and runs the workflow |
| `src/services/langflow/errors.ts` | `LangflowError` types and user-safe codes |
| `src/services/langflow/normalize.ts` | Converts raw response to `AnalysisResult` |
| `src/services/langflow/response.ts` | Extracts text and error flags from responses |
| `src/utils/fileValidation.ts` | `.json` extension, parse, and size validation |
| `src/utils/analysisParser.ts` | Parses the agent's markdown report sections |
| `src/hooks/useFlakyTestAnalysis.ts` | UI state machine coordinating the flow |
| `src/pages/FlakyTestAnalyzerPage.tsx` | Single page layout and state switch |
| `src/components/upload/*` | Build upload cards and analysis trigger |
| `src/components/analysis/*` | Dashboard panels and tables |
| `src/components/common/*` | Shared UI primitives |

## UI state machine

```
idle
  -> analyzing (preparing -> sending -> generating)
  -> success  (render AnalysisDashboard)
  -> error    (show message, keep uploads for retry)
```

`reset()` clears uploads, status, progress, error, and result.

## Response normalization

1. Reject non-object payloads.
2. Reject failed workflow runs (`status === "failed"`, `has_errors === true`, non-empty
   `errors`, or `output.reason === "failed"`).
3. Read text from `output.text`, then `outputs[*].content` (v2), with legacy v1
   message paths as a compatibility fallback.
4. Try direct JSON or fenced JSON structured output.
5. Otherwise parse the markdown report into:
   - `flakyTests[]`
   - `consistentFailures[]`
   - `rerunRecommendation { rerun[], engineering[] }`
   - `summary { flakyCount?, consistentFailureCount?, build1Total?, build2Total?, health?, text? }`
6. Keep `rawResponse` for the **AI Analysis** panel. If nothing structured was found,
   set `fallbackOnly: true` so the UI shows a notice instead of crashing.
