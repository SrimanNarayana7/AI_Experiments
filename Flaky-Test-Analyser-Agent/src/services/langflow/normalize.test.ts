import { describe, expect, it } from 'vitest';
import { normalizeLangflowResponse } from './normalize';
import { LangflowError } from './errors';

function workflowPayload(text: string): unknown {
  return {
    flow_id: '96d1435f-1a02-40f1-9163-c10e204b1e97',
    session_id: 'session-1',
    status: 'completed',
    output: { reason: 'single', text, source: 'ChatOutput-ZWDrm' },
    outputs: {
      'ChatOutput-ZWDrm': { type: 'message', display_name: 'Chat Output', content: text },
    },
    errors: [],
    has_errors: false,
  };
}

const REPORT = `## FLAKY_TESTS
| Test Name | Build 1 | Build 2 | Likely Cause | Recommended Action |
|---|---|---|---|---|
| Checkout › Apply coupon | PASS | FAIL | Timing | Rerun |

## CONSISTENT_FAILURES
| Test Name | Build 1 | Build 2 | Probable Root Cause | Recommended Action |
|---|---|---|---|---|
| Login › Auth | FAIL | FAIL | Schema change | Send to Engineering |

## SUMMARY
1 flaky, 1 consistent.`;

describe('normalizeLangflowResponse', () => {
  it('parses a natural-language report from output.text', () => {
    const result = normalizeLangflowResponse(workflowPayload(REPORT));
    expect(result.flakyTests).toHaveLength(1);
    expect(result.consistentFailures).toHaveLength(1);
    expect(result.rawResponse).toBe(REPORT);
    expect(result.fallbackOnly).toBe(false);
  });

  it('falls back to outputs map when output.text is null', () => {
    const payload = {
      status: 'completed',
      output: { reason: 'multiple', text: null, source: null },
      outputs: {
        'ChatOutput-ZWDrm': { type: 'message', display_name: 'Chat Output', content: REPORT },
      },
    };
    const result = normalizeLangflowResponse(payload);
    expect(result.flakyTests).toHaveLength(1);
    expect(result.rawResponse).toBe(REPORT);
  });

  it('parses a fenced JSON structured payload', () => {
    const text =
      '```json\n{"flakyTests":[{"name":"A","hypothesis":"timing"}],"consistentFailures":[],"summary":{"flakyCount":1}}\n```';
    const result = normalizeLangflowResponse(workflowPayload(text));
    expect(result.flakyTests).toHaveLength(1);
    expect(result.flakyTests[0].name).toBe('A');
    expect(result.summary.flakyCount).toBe(1);
  });

  it('throws a LangflowError when the workflow run failed', () => {
    const payload = {
      status: 'failed',
      output: { reason: 'failed', text: null, source: null },
      outputs: {},
      errors: [{ error: 'Error running graph', code: 'EXECUTION_ERROR' }],
      has_errors: true,
    };
    expect(() => normalizeLangflowResponse(payload)).toThrow(LangflowError);
  });

  it('throws a LangflowError when no response text is present', () => {
    expect(() => normalizeLangflowResponse({ outputs: {} })).toThrow(LangflowError);
  });

  it('throws a LangflowError for a non-object response', () => {
    expect(() => normalizeLangflowResponse('not-an-object')).toThrow(LangflowError);
  });

  it('normalizes a structured rerunRecommendation object', () => {
    const text =
      '```json\n{"flakyTests":[],"consistentFailures":[],"rerunRecommendation":{"rerun":["A"],"engineering":["B"]}}\n```';
    const result = normalizeLangflowResponse(workflowPayload(text));
    expect(result.rerunRecommendation.rerun).toEqual(['A']);
    expect(result.rerunRecommendation.engineering).toEqual(['B']);
  });
});
