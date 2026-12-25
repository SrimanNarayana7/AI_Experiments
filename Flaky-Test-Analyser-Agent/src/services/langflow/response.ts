/**
 * Helpers for reading Langflow workflow responses.
 *
 * Supports the v2 workflow response contract:
 *   { status, output: { reason, text, source }, outputs: { [id]: { content } }, errors }
 *
 * Legacy v1 chat-run payloads are also accepted so older responses still
 * normalize correctly.
 */

export function getPath(source: unknown, path: string): unknown {
  if (typeof source !== 'object' || source === null) {
    return undefined;
  }
  let current: unknown = source;
  for (const segment of path.split('.')) {
    if (typeof current !== 'object' || current === null) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value : undefined;
}

/**
 * Locates the raw text content of a Langflow response.
 *
 * v2: `payload.output.text` when it is a single text answer, otherwise the
 * first non-empty `content` in the `outputs` map.
 * v1: `outputs[].outputs.message.message.text` or
 * `outputs[].outputs[0].results.message.data.text`.
 */
export function extractResponseText(payload: unknown): string | undefined {
  if (!isRecord(payload)) {
    return undefined;
  }

  const direct = nonEmptyString(payload.output && isRecord(payload.output) ? payload.output.text : undefined);
  if (direct) {
    return direct;
  }

  const outputs = payload.outputs;
  if (isRecord(outputs)) {
    for (const entry of Object.values(outputs)) {
      if (isRecord(entry)) {
        const content = nonEmptyString(entry.content) ?? nonEmptyString(entry.text);
        if (content) {
          return content;
        }
      }
    }
  }

  if (Array.isArray(outputs)) {
    for (const item of outputs) {
      const text = nonEmptyString(getPath(item, 'outputs.0.results.message.data.text'));
      if (text) {
        return text;
      }
      const legacy = nonEmptyString(getPath(item, 'outputs.message.message.text'));
      if (legacy) {
        return legacy;
      }
    }
  }

  return undefined;
}

/** True when a v2 workflow response reports a failed run or errors. */
export function hasWorkflowErrors(payload: unknown): boolean {
  if (!isRecord(payload)) {
    return false;
  }
  if (payload.status === 'failed' || payload.has_errors === true) {
    return true;
  }
  if (Array.isArray(payload.errors) && payload.errors.length > 0) {
    return true;
  }
  const reason = payload.output && isRecord(payload.output) ? payload.output.reason : undefined;
  return reason === 'failed';
}

/** Attempts to parse a string as JSON. Returns undefined when parsing fails. */
export function parseJsonValue(text: string): unknown | undefined {
  const cleaned = text.trim();
  if (cleaned.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(cleaned) as unknown;
  } catch {
    return undefined;
  }
}
