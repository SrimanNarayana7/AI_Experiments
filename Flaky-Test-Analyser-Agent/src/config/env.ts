/**
 * Runtime configuration.
 *
 * Values come from Vite environment variables at build/serve time:
 *
 * - VITE_LANGFLOW_API_URL        — Langflow server origin (e.g. http://localhost:7860)
 * - VITE_LANGFLOW_FLOW_ID        — Flaky Test Analyzer workflow id
 * - VITE_LANGFLOW_BUILD1_NODE_ID — Read File node id for Build 1
 * - VITE_LANGFLOW_BUILD2_NODE_ID — Read File node id for Build 2
 * - VITE_LANGFLOW_API_KEY        — optional browser-safe key (dev only)
 * - VITE_LANGFLOW_PROXY_URL      — optional secure proxy base URL
 * - VITE_LANGFLOW_TIMEOUT_MS     — analysis timeout in milliseconds
 */

function readEnv(name: string): string | undefined {
  const value = import.meta.env[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function readEnvNumber(name: string, fallback: number): number {
  const value = readEnv(name);
  if (!value) {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export interface LangflowConfig {
  /** Base URL of the Langflow server, e.g. `http://localhost:7860`. */
  baseUrl: string;
  /** Id of the Flaky Test Analyzer workflow to run. */
  flowId: string;
  /** Read File node id that receives the Build 1 file. */
  build1NodeId: string;
  /** Read File node id that receives the Build 2 file. */
  build2NodeId: string;
  /** Browser-safe API key, or undefined when a proxy is used. */
  apiKey: string | undefined;
  /** Optional secure proxy base URL (keeps the API key server-side). */
  proxyUrl: string | undefined;
  /** Request timeout in milliseconds. */
  timeoutMs: number;
}

const config: LangflowConfig = {
  baseUrl: readEnv('VITE_LANGFLOW_API_URL') ?? 'http://localhost:7860',
  flowId: readEnv('VITE_LANGFLOW_FLOW_ID') ?? '96d1435f-1a02-40f1-9163-c10e204b1e97',
  build1NodeId: readEnv('VITE_LANGFLOW_BUILD1_NODE_ID') ?? 'File-JuVOQ',
  build2NodeId: readEnv('VITE_LANGFLOW_BUILD2_NODE_ID') ?? 'File-4pDXa',
  apiKey: readEnv('VITE_LANGFLOW_API_KEY'),
  proxyUrl: readEnv('VITE_LANGFLOW_PROXY_URL'),
  timeoutMs: readEnvNumber('VITE_LANGFLOW_TIMEOUT_MS', 120_000),
};

export default config;
