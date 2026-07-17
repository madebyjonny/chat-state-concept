import type { Capabilities, ChatMode } from './types';

/**
 * THE single source of truth for "what's allowed right now".
 *
 * This is the function that replaces the scattered
 * `if (mode === 'foo' && !someFlag)` checks that accumulate across a
 * feature-on-feature-on-feature codebase. It's used:
 *
 *   1. In the mock server (src/mocks/handlers.ts) to enforce gating
 *      server-side — the "real" enforcement.
 *   2. In the UI (DemoPrompts, ModeSelector, ChatWindow) to disable
 *      affordances client-side — so the user isn't even offered an
 *      action the server will reject.
 *
 * Both call the exact same function. There is no second copy of this
 * logic to drift out of sync.
 */
export function getCapabilities(mode: ChatMode): Capabilities {
  switch (mode) {
    case 'compliance-review':
      return {
        webSearchEnabled: false,
        mcpAsyncEnabled: true,
        exportEnabled: false,
      };
    case 'offline':
      return {
        webSearchEnabled: false,
        mcpAsyncEnabled: false,
        exportEnabled: false,
      };
    case 'standard':
    default:
      return {
        webSearchEnabled: true,
        mcpAsyncEnabled: true,
        exportEnabled: true,
      };
  }
}

export const MODE_LABELS: Record<ChatMode, string> = {
  standard: 'Standard',
  'compliance-review': 'Compliance Review',
  offline: 'Offline / Air-gapped',
};

export const MODE_DESCRIPTIONS: Record<ChatMode, string> = {
  standard: 'All tools available.',
  'compliance-review':
    'Web search & external export disabled. Async analysis jobs still allowed.',
  offline: 'No network-dependent tools of any kind. Text only.',
};
