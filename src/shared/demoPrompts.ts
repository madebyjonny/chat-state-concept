import type { DemoPromptDef } from './types';

export const DEMO_PROMPTS: DemoPromptDef[] = [
  {
    id: 'plain',
    label: 'Ask a plain question',
    text: 'Can you summarize what a state machine is, in two sentences?',
    scenario: 'plain',
    hint: 'Baseline: plain streamed text, no tools involved.',
  },
  {
    id: 'web-search',
    label: 'Trigger a web search tool call',
    text: 'What were the top 3 headlines in enterprise AI this week?',
    scenario: 'web-search',
    requiresCapability: 'webSearchEnabled',
    hint: 'Synchronous tool call: input → output → resumed text, all in one stream.',
  },
  {
    id: 'async-mcp',
    label: 'Kick off a long-running MCP job',
    text: 'Run a deep compliance analysis over the last quarter of transactions.',
    scenario: 'async-mcp',
    requiresCapability: 'mcpAsyncEnabled',
    hint:
      'The stream finishes immediately with "job accepted". The real result lands 4-9s later, correlated by job id, even if you switch tabs.',
  },
  {
    id: 'export',
    label: 'Export results to an external system',
    text: 'Export these findings to the external case-management system.',
    scenario: 'export',
    requiresCapability: 'exportEnabled',
    hint:
      'Disabled entirely in Compliance Review / Offline mode — both in the UI and, if you force it via free text, on the mock server too.',
  },
  {
    id: 'transient-error',
    label: 'Simulate a mid-stream provider error',
    text: 'Do something that will fail halfway through, please.',
    scenario: 'transient-error',
    hint: 'Shows the error path: partial text already committed, then a clean error state.',
  },
];
