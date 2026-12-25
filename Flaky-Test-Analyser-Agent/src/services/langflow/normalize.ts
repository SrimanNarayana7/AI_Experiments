import type { AnalysisResult } from '../../types/flakyTest';
import {
  extractResponseText,
  hasWorkflowErrors,
  parseJsonValue,
} from './response';
import { parseAnalysisText } from '../../utils/analysisParser';
import { LangflowError } from './errors';

/**
 * Normalizes a raw Langflow v2 workflow response into a typed AnalysisResult.
 *
 * The response exposes the chat answer at `output.text` (or entries in the
 * `outputs` map when the run has multiple outputs). The content can be:
 * - plain text (the natural-language report), or
 * - a JSON string / fenced JSON block with structured fields.
 *
 * This layer extracts the text, parses the four report sections, and keeps
 * the raw text for the AI Analysis panel. It never fabricates missing values.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item));
  }
  return [];
}

function normalizeRerunRecommendation(
  value: unknown,
): AnalysisResult['rerunRecommendation'] {
  if (isRecord(value)) {
    return {
      rerun: toArray(value.rerun),
      engineering: toArray(value.engineering),
    };
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    return { rerun: [], engineering: [value.trim()] };
  }
  return { rerun: [], engineering: [] };
}

function fromStructuredJson(
  parsed: Record<string, unknown>,
  rawText: string,
): AnalysisResult {
  return {
    flakyTests: Array.isArray(parsed.flakyTests)
      ? (parsed.flakyTests as AnalysisResult['flakyTests'])
      : [],
    consistentFailures: Array.isArray(parsed.consistentFailures)
      ? (parsed.consistentFailures as AnalysisResult['consistentFailures'])
      : [],
    rerunRecommendation: normalizeRerunRecommendation(parsed.rerunRecommendation),
    summary:
      isRecord(parsed.summary) || typeof parsed.summary === 'string'
        ? (parsed.summary as AnalysisResult['summary'])
        : {},
    rawResponse: rawText,
    fallbackOnly: false,
  };
}

/** Returns a typed result when the text is JSON or contains a JSON fence. */
function tryStructuredJson(text: string): AnalysisResult | undefined {
  const direct = parseJsonValue(text);
  if (isRecord(direct)) {
    return fromStructuredJson(direct, text);
  }

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) {
    const parsedFenced = parseJsonValue(fenced[1]);
    if (isRecord(parsedFenced)) {
      return fromStructuredJson(parsedFenced, text);
    }
  }
  return undefined;
}

/**
 * Normalizes the raw Langflow workflow response into a typed AnalysisResult.
 * Throws a LangflowError when the run failed or no answer text is present.
 */
export function normalizeLangflowResponse(payload: unknown): AnalysisResult {
  if (!isRecord(payload)) {
    throw new LangflowError(
      'INVALID_RESPONSE',
      'Langflow returned an unexpected response format.',
    );
  }

  if (hasWorkflowErrors(payload)) {
    throw new LangflowError(
      'LANGFLOW_ERROR',
      'Langflow could not analyze these builds. Check the uploaded files and try again.',
    );
  }

  const text = extractResponseText(payload);
  if (!text) {
    throw new LangflowError(
      'INVALID_RESPONSE',
      'Analysis completed, but the response could not be rendered as structured results.',
    );
  }

  const structured = tryStructuredJson(text);
  if (structured) {
    return structured;
  }

  return parseAnalysisText(text);
}
