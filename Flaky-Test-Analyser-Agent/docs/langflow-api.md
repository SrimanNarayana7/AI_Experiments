# Langflow API Contract (v2)

The frontend uses Langflow's v2 workflow API. The workflow id and Read File node ids
are configurable in `.env.local`.

Defaults:

- flow id: `96d1435f-1a02-40f1-9163-c10e204b1e97`
- Build 1 Read File node: `File-JuVOQ`
- Build 2 Read File node: `File-4pDXa`

## Authentication

Send the key as `x-api-key`. Never commit the real key.

```bash
-H "x-api-key: $LANGFLOW_API_KEY"
```

## 1. Upload a build file

```
POST {base}/api/v2/files/?flow_id={flowId}
Content-Type: multipart/form-data
```

Form field: `file`.

Example:

```bash
curl -X POST "http://localhost:7860/api/v2/files/?flow_id=96d1435f-1a02-40f1-9163-c10e204b1e97" \
  -H "x-api-key: $LANGFLOW_API_KEY" \
  -F "file=@./build1-result.json"
```

Response:

```json
{
  "id": "2551cf51-4a01-4cc8-883e-73700bd0f63a",
  "name": "build1-result",
  "path": "user-8a26297f-8895-47be-99c5-6764bf786bd8/build1-result.json",
  "size": 14432,
  "provider": null
}
```

The `path` value is passed to the workflow tweaks.

## 2. Run the workflow

```
POST {base}/api/v2/workflows
Content-Type: application/json
```

Body fields used by the app:

| Field | Type | Description |
| --- | --- | --- |
| `flow_id` | string | Workflow UUID |
| `input_value` | string | Chat-style input value |
| `tweaks` | object | Per-component overrides keyed by component id |
| `session_id` | string \| null | Optional chat session |
| `mode` | `sync` \| `stream` \| `background` | Default `sync` |
| `files` | string[] | Only for `stream`/`background`; not supported in `sync` |

The two Read File nodes must receive uploaded file paths. The app supplies them
through `tweaks`:

```json
{
  "flow_id": "96d1435f-1a02-40f1-9163-c10e204b1e97",
  "input_value": "Analyze flakiness across these two Playwright builds.",
  "tweaks": {
    "File-JuVOQ": { "path": ["user-.../build1-....json"] },
    "File-4pDXa": { "path": ["user-.../build2-....json"] }
  }
}
```

Minimal curl (no files; useful for connectivity checks):

```bash
curl -X POST "http://localhost:7860/api/v2/workflows" \
  -H "Content-Type: application/json" \
  -H "x-api-key: $LANGFLOW_API_KEY" \
  -d '{
    "flow_id": "96d1435f-1a02-40f1-9163-c10e204b1e97",
    "input_value": "hello world!"
  }'
```

Without files, the Read File components return:

```
Error building Component Read File: No files to process.
```

## 3. Response

```json
{
  "flow_id": "96d1435f-1a02-40f1-9163-c10e204b1e97",
  "session_id": "<pass back to continue the same chat>",
  "status": "completed",
  "output": {
    "reason": "single",
    "text": "Hi there! How can I help?",
    "source": "ChatOutput-ZWDrm"
  },
  "outputs": {
    "ChatOutput-ZWDrm": {
      "type": "message",
      "display_name": "Chat Output",
      "content": "Hi there! How can I help?"
    }
  },
  "errors": [],
  "has_errors": false
}
```

Notes:

- `output.text` is `null` when there is no single text answer.
- `output.reason` explains why (`single`, `multiple`, `none`, `non_string`, `failed`).
  For non-`single` reasons, read the `outputs` map.
- A failed run still returns HTTP 200 with `status: "failed"`, `has_errors: true`, and
  a populated `errors` array.

## Client behavior

`src/services/langflow/client.ts`:

1. Uploads both builds in parallel to `/api/v2/files/?flow_id=...`.
2. Runs `POST /api/v2/workflows` with the returned paths in `tweaks`.
3. Aborts on timeout (`VITE_LANGFLOW_TIMEOUT_MS`).
4. Maps HTTP 400/401/403/404/408/429/5xx, network failures, and timeouts to
   `LangflowError` with user-safe messages.

`src/services/langflow/normalize.ts`:

1. Rejects failed workflow responses.
2. Extracts text from `output.text`, then `outputs[*].content`.
3. Parses structured JSON or the markdown report sections.
4. Keeps the raw text for the AI Analysis panel.
