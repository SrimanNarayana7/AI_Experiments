import config from '../../config/env';
import { LangflowError } from './errors';

/**
 * langflowClient — the only module that talks to Langflow.
 *
 * Uses the Langflow v2 workflow API:
 * 1. POST /api/v2/files/?flow_id={flowId} — uploads each build result.json.
 * 2. POST /api/v2/workflows — runs the workflow with `tweaks` that point the
 *    two Read File nodes at the uploaded files.
 *
 * Handles HTTP errors, timeouts, and malformed responses. The UI never sees
 * Langflow's internal response structure.
 */

export const LANGFLOW_FILES_PATH = '/api/v2/files/';
export const LANGFLOW_WORKFLOWS_PATH = '/api/v2/workflows';

const RUN_INPUT_VALUE = 'Analyze flakiness across these two Playwright builds.';

export interface BuildFileInput {
  fileName: string;
  content: string;
}

interface UploadedFile {
  path: string;
}

function apiBase(): string {
  return (config.proxyUrl ?? config.baseUrl).replace(/\/+$/, '');
}

function authHeaders(): Record<string, string> {
  return config.apiKey ? { 'x-api-key': config.apiKey } : {};
}

function uploadFileName(prefix: 'build1' | 'build2', originalName: string): string {
  const safe = originalName.replace(/[^\w.-]+/g, '_') || 'result.json';
  const stamped = `${prefix}-${Date.now().toString(36)}-${safe}`;
  return stamped.toLowerCase().endsWith('.json') ? stamped : `${stamped}.json`;
}

async function send(
  url: string,
  init: Omit<RequestInit, 'signal'>,
  signal: AbortSignal,
): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new LangflowError(
        'TIMEOUT',
        'The analysis took longer than expected. Please try again.',
      );
    }
    throw new LangflowError(
      'NETWORK_ERROR',
      'Unable to connect to the Flaky Test Analyzer service. Check that Langflow is running and try again.',
    );
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new LangflowError('INVALID_RESPONSE', 'Langflow returned an unreadable response.');
  }
}

async function uploadBuildFile(
  build: BuildFileInput,
  prefix: 'build1' | 'build2',
  signal: AbortSignal,
): Promise<string> {
  const form = new FormData();
  form.append(
    'file',
    new Blob([build.content], { type: 'application/json' }),
    uploadFileName(prefix, build.fileName),
  );

  const url = `${apiBase()}${LANGFLOW_FILES_PATH}?flow_id=${encodeURIComponent(config.flowId)}`;
  const response = await send(
    url,
    {
      method: 'POST',
      headers: authHeaders(),
      body: form,
    },
    signal,
  );

  if (!response.ok) {
    throw mapHttpError(response.status);
  }

  const payload = await readJson(response);
  const path =
    typeof payload === 'object' && payload !== null && 'path' in payload
      ? (payload as UploadedFile).path
      : undefined;
  if (typeof path !== 'string' || path.length === 0) {
    throw new LangflowError('INVALID_RESPONSE', 'Langflow did not accept the uploaded build file.');
  }
  return path;
}

async function runWorkflow(
  build1Path: string,
  build2Path: string,
  signal: AbortSignal,
): Promise<unknown> {
  const body = {
    flow_id: config.flowId,
    input_value: RUN_INPUT_VALUE,
    tweaks: {
      [config.build1NodeId]: { path: [build1Path] },
      [config.build2NodeId]: { path: [build2Path] },
    },
  };

  const response = await send(
    `${apiBase()}${LANGFLOW_WORKFLOWS_PATH}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(),
      },
      body: JSON.stringify(body),
    },
    signal,
  );

  if (!response.ok) {
    throw mapHttpError(response.status);
  }

  return readJson(response);
}

function mapHttpError(status: number): LangflowError {
  switch (status) {
    case 400:
      return new LangflowError(
        'INVALID_INPUT',
        'Langflow rejected the analysis request. Verify the uploaded files are valid Playwright result.json files.',
      );
    case 401:
      return new LangflowError(
        'UNAUTHORIZED',
        'Langflow rejected the request. Check the configured API key.',
      );
    case 403:
      return new LangflowError('FORBIDDEN', 'Access to the Langflow workflow is forbidden.');
    case 404:
      return new LangflowError(
        'NOT_FOUND',
        'The Langflow workflow could not be found. Verify the flow id in your environment configuration.',
      );
    case 408:
      return new LangflowError(
        'TIMEOUT',
        'The analysis took longer than expected. Please try again.',
        true,
      );
    case 429:
      return new LangflowError(
        'LANGFLOW_ERROR',
        'Langflow is rate-limiting requests. Please wait and retry.',
        true,
      );
    default:
      if (status >= 500) {
        return new LangflowError(
          'LANGFLOW_ERROR',
          'Langflow reported an internal error while analyzing the builds.',
          true,
        );
      }
      return new LangflowError('LANGFLOW_ERROR', 'Langflow could not analyze these builds.');
  }
}

/**
 * Uploads both Playwright result.json contents to Langflow, runs the Flaky
 * Test Analyzer workflow, and returns the raw v2 workflow response payload.
 *
 * Throws a LangflowError with a user-safe message on failure.
 */
export async function analyzeFlakyTests(
  build1: BuildFileInput,
  build2: BuildFileInput,
): Promise<unknown> {
  if (!build1.content.trim() || !build2.content.trim()) {
    throw new LangflowError(
      'INVALID_INPUT',
      'Both Build 1 and Build 2 must contain valid JSON before analysis.',
    );
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    const [build1Path, build2Path] = await Promise.all([
      uploadBuildFile(build1, 'build1', controller.signal),
      uploadBuildFile(build2, 'build2', controller.signal),
    ]);
    return await runWorkflow(build1Path, build2Path, controller.signal);
  } finally {
    window.clearTimeout(timer);
  }
}
