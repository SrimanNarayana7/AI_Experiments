# LangFlow — AI Locator Analyzer

LangFlow Desktop deployment of the locator generation pipeline. LangFlow Desktop runs the AI orchestration locally, and the Node backend in `../backend` calls its run endpoint and validates the structured JSON output.

## Files

| Path | Purpose |
|---|---|
| `flows/ai_locator_analyzer.json` | Importable flow: Chat Input → DOM Processor → Locator Analysis Prompt → Chat Model → JSON Response Parser → Chat Output. |
| `prompts/locator_analysis.md` | Reference prompt embedded in the flow's Prompt Template node. |

## Import into LangFlow Desktop

1. Install and start **LangFlow Desktop 1.11.x**. It serves `http://localhost:7860`.
2. Open **New Project → Import** and select `flows/ai_locator_analyzer.json`.
3. Open the **AI Locator Analyzer** node and pick your model (ships as OpenAI-compatible `deepseek-chat`). Set your provider API key in LangFlow global variables or the node's `API Key` field.
4. Create an API key in **Settings → API Keys** (Desktop requires one to call the run endpoint).
5. Click the flow name and copy the **flow id** from the URL.
6. Set the backend environment in `../backend/.env`:

```env
LLM_PROVIDER=langflow
LANGFLOW_BASE_URL=http://localhost:7860
LANGFLOW_FLOW_ID=<flow id from the URL>
LANGFLOW_API_KEY=<LangFlow API key>
```

7. Restart the backend and analyze as usual. The backend health badge shows `API · langflow`.

## How it works

The flow implements the node list from [docs/implementation-plan.md](../docs/implementation-plan.md):

1. **Chat Input** — receives the payload from the backend or the Playground.
2. **DOM Processor** (custom Python component) — accepts the backend's JSON envelope (`elementList`, `framework`, `language`, `warnings`, `sourceNote`, `contextNote`) or raw HTML/DOM, extracts interactive elements (`button`, `input`, `a`, …), keeps stable attributes (`id`, `name`, `role`, `aria-*`, `data-*`, placeholder, text), strips scripts/styles, and limits oversized input.
3. **Locator Analysis Prompt** — injects the payload into the senior QA locator-engineer prompt with the scoring model and strategy order from `prompts/locator_analysis.md`.
4. **Chat Model** — OpenAI-compatible `deepseek-chat` by default, temperature `0.2`, max tokens `5000`; swap to any model LangFlow supports.
5. **JSON Response Parser** (custom Python component) — extracts the JSON from the LLM reply (handles Markdown fences), repairs it (`json_repair`), and returns a plain JSON message instead of Markdown.
6. **Chat Output** — returns the structured locator analysis.

### Backend contract

- The backend POSTs to `POST /api/v1/run/{flowId}?stream=false` with `output_type: "chat"`, `input_type: "chat"`, and the JSON envelope as `input_value`:

```json
{
  "framework": "playwright",
  "language": "typescript",
  "elementList": "…",
  "warnings": [],
  "sourceNote": "raw HTML supplied by the user",
  "contextNote": ""
}
```

- The DOM Processor reads the envelope directly. LangFlow tweaks are not used because they drop edge-connected inputs.
- The backend extracts the final chat message text and runs strict schema validation, score clamping, deterministic locator validation, and Page Object assembly on its own side.

## Notes

- The Chat Model node defaults to OpenAI-compatible `deepseek-chat`; swap to any model LangFlow supports (OpenAI-compatible, Anthropic, local Ollama).
- LangFlow API keys and provider keys stay server-side / in LangFlow Desktop — never in frontend environment variables.
- If the flow is re-imported, its id changes; update `LANGFLOW_FLOW_ID` in `backend/.env` and restart the backend.
