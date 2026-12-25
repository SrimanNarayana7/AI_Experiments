/**
 * Langflow integration for the Flaky Test Analyzer workflow.
 *
 * Public surface: analyzeFlakyTests (raw payload) and normalizeLangflowResponse
 * (typed AnalysisResult). Components should use the useFlakyTestAnalysis hook
 * rather than calling these directly.
 */

export { analyzeFlakyTests, LANGFLOW_FILES_PATH, LANGFLOW_WORKFLOWS_PATH } from './client';
export type { BuildFileInput } from './client';
export { normalizeLangflowResponse } from './normalize';
export { LangflowError } from './errors';
export type { LangflowErrorCode, LangflowResult } from './errors';
