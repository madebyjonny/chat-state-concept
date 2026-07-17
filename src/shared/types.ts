// Shared types used by BOTH the "client" code and the mock server (MSW handlers).
// In a real app these would live in a shared package consumed by both the
// front end and the backend — the point being: capability rules are defined
// ONCE and enforced in both places, not duplicated.

export type ChatMode = 'standard' | 'compliance-review' | 'offline';

export interface Capabilities {
  webSearchEnabled: boolean;
  mcpAsyncEnabled: boolean;
  exportEnabled: boolean;
}

export type ScenarioId =
  | 'plain'
  | 'web-search'
  | 'async-mcp'
  | 'export'
  | 'transient-error';

export interface DemoPromptDef {
  id: string;
  label: string;
  text: string;
  scenario: ScenarioId;
  /** If set, this prompt is only enabled when the chat's current mode grants this capability. */
  requiresCapability?: keyof Capabilities;
  hint: string;
}

// Message metadata we attach to each user message so the mock server knows
// which canned scenario to play back, without needing real NLP/an LLM call.
export interface DemoMessageMetadata {
  scenario?: ScenarioId;
}

export interface JobRecord {
  id: string;
  chatId: string;
  label: string;
  status: 'queued' | 'done';
  startedAt: number;
  durationMs: number;
}

export interface ChatEventLogEntry {
  id: string;
  chatId: string;
  at: number;
  label: string;
  kind: 'info' | 'tool' | 'job' | 'blocked' | 'error' | 'mode';
}
