import { assign, setup } from 'xstate';
import type { ChatEventLogEntry, ChatMode, JobRecord } from '../shared/types';
import { nanoid } from 'nanoid';

// ---------------------------------------------------------------------------
// This machine does NOT duplicate what useChat() already tracks (submitted /
// streaming / ready / error — that's `status`, straight from the AI SDK).
//
// Instead it owns exactly the things a "feature built on a feature" codebase
// usually gets wrong:
//   - an explicit, inspectable log of domain events (for the Event Inspector)
//   - the set of async MCP jobs currently in flight FOR THIS CHAT ONLY
//   - a guard that stops you switching modes while a job for this chat is
//     still running — a concrete example of "some features can't happen
//     while other things are enabled", modeled as a transition guard instead
//     of an `if` scattered through a component.
//
// Every chat tab spawns its own instance of this machine — that's the
// isolation boundary. Two chats' machines never share context, so results
// arriving out of order for one chat can never leak into another.
// ---------------------------------------------------------------------------

export interface ChatMachineContext {
  chatId: string;
  mode: ChatMode;
  jobs: JobRecord[];
  log: ChatEventLogEntry[];
}

export type ChatMachineEvent =
  | { type: 'REQUEST_MODE_CHANGE'; mode: ChatMode }
  | { type: 'TOOL_BLOCKED'; tool: string; reason: string }
  | { type: 'JOB_QUEUED'; jobId: string; label: string; durationMs: number }
  | { type: 'JOB_RESOLVED'; jobId: string }
  | { type: 'STREAM_ERROR'; message: string }
  | { type: 'LOG'; label: string; kind: ChatEventLogEntry['kind'] };

function pushLog(
  context: ChatMachineContext,
  label: string,
  kind: ChatEventLogEntry['kind'],
): ChatEventLogEntry[] {
  const entry: ChatEventLogEntry = {
    id: nanoid(),
    chatId: context.chatId,
    at: Date.now(),
    label,
    kind,
  };
  // Cap the log so a long demo session doesn't grow unbounded.
  return [...context.log, entry].slice(-200);
}

export const chatMachine = setup({
  types: {
    context: {} as ChatMachineContext,
    events: {} as ChatMachineEvent,
    input: {} as { chatId: string; mode: ChatMode },
  },
  guards: {
    hasActiveJobs: ({ context }) => context.jobs.length > 0,
  },
}).createMachine({
  id: 'chat',
  context: ({ input }) => ({
    chatId: input.chatId,
    mode: input.mode,
    jobs: [],
    log: [],
  }),
  initial: 'ready',
  states: {
    ready: {
      on: {
        REQUEST_MODE_CHANGE: [
          {
            guard: 'hasActiveJobs',
            actions: assign({
              log: ({ context, event }) =>
                pushLog(
                  context,
                  `Mode change to "${event.mode}" rejected — ${context.jobs.length} job(s) still running for this chat.`,
                  'blocked',
                ),
            }),
          },
          {
            actions: assign({
              mode: ({ event }) => event.mode,
              log: ({ context, event }) =>
                pushLog(context, `Mode changed to "${event.mode}".`, 'mode'),
            }),
          },
        ],
        TOOL_BLOCKED: {
          actions: assign({
            log: ({ context, event }) =>
              pushLog(
                context,
                `Blocked "${event.tool}" — ${event.reason}`,
                'blocked',
              ),
          }),
        },
        JOB_QUEUED: {
          actions: assign({
            jobs: ({ context, event }) => [
              ...context.jobs,
              {
                id: event.jobId,
                chatId: context.chatId,
                label: event.label,
                status: 'queued',
                startedAt: Date.now(),
                durationMs: event.durationMs,
              },
            ],
            log: ({ context, event }) =>
              pushLog(context, `Job queued: ${event.label}`, 'job'),
          }),
        },
        JOB_RESOLVED: {
          actions: assign({
            jobs: ({ context, event }) =>
              context.jobs.filter((j) => j.id !== event.jobId),
            log: ({ context, event }) => {
              const job = context.jobs.find((j) => j.id === event.jobId);
              return pushLog(
                context,
                `Job resolved: ${job?.label ?? event.jobId}`,
                'job',
              );
            },
          }),
        },
        STREAM_ERROR: {
          actions: assign({
            log: ({ context, event }) =>
              pushLog(context, `Stream error: ${event.message}`, 'error'),
          }),
        },
        LOG: {
          actions: assign({
            log: ({ context, event }) => pushLog(context, event.label, event.kind),
          }),
        },
      },
    },
  },
});
