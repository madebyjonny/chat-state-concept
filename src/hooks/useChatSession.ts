import { useEffect, useMemo, useRef } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import { useMachine } from '@xstate/react';
import { chatMachine } from '../machines/chatMachine';
import { useGlobalStore } from '../store/globalStore';
import type { ChatMode, ScenarioId } from '../shared/types';

interface McpJobData {
  status: 'queued' | 'done';
  label: string;
  etaSeconds?: number;
  result?: string;
}

/**
 * The whole point of this hook: compose the AI SDK's transport/harness
 * (useChat — handles the wire protocol, streaming, message assembly) with
 * OUR domain state machine (chatMachine — handles mode gating, job
 * tracking, the event log). Neither one knows about the other's internals.
 *
 * Call this once per open chat tab. Every call gets its own useChat instance
 * and its own machine actor — that's the isolation boundary. Nothing here
 * is keyed by a shared `chats[chatId]` blob.
 */
export function useChatSession(chatId: string, initialMode: ChatMode) {
  const [machineState, send] = useMachine(chatMachine, {
    input: { chatId, mode: initialMode },
  });

  // The machine's context.mode is the single source of truth once mounted —
  // NOT the initialMode prop. A mode change only takes effect if the guarded
  // REQUEST_MODE_CHANGE transition accepts it (it's rejected while a job for
  // this chat is still in flight), so nothing else should assume a mode
  // switch always succeeds.
  const mode = machineState.context.mode;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const requestModeChange = (next: ChatMode) => {
    send({ type: 'REQUEST_MODE_CHANGE', mode: next });
  };

  useEffect(() => {
    useGlobalStore.getState().setChatMode(chatId, mode);
  }, [chatId, mode]);

  const processedPartIds = useRef<Set<string>>(new Set());

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/chat',
        body: () => ({ mode: modeRef.current, chatId }),
      }),
    [chatId],
  );

  const chat = useChat({
    id: chatId,
    transport,
    onData: (dataPart) => {
      if (dataPart.type === 'data-mcpJob' && dataPart.id) {
        const data = dataPart.data as McpJobData;
        const jobId = dataPart.id;
        if (data.status === 'queued' && !processedPartIds.current.has(jobId)) {
          processedPartIds.current.add(jobId);
          const durationMs = (data.etaSeconds ?? 5) * 1000;

          send({
            type: 'JOB_QUEUED',
            jobId,
            label: data.label,
            durationMs,
          });
          useGlobalStore.getState().registerJob({
            id: jobId,
            chatId,
            label: data.label,
            status: 'queued',
            startedAt: Date.now(),
            durationMs,
          });

          // The resolution timer lives entirely on the client, independent
          // of the HTTP request that queued it (which has already
          // finished). This is the out-of-order / arrives-later case:
          // the user may have switched tabs, sent other messages, or
          // changed mode by the time this fires — the update still lands
          // on the correct chat and the correct message part, matched by
          // job id, and nothing else.
          window.setTimeout(() => {
            chat.setMessages((prev: UIMessage[]) =>
              prev.map((m) => ({
                ...m,
                parts: m.parts.map((p) =>
                  p.type === 'data-mcpJob' && (p as { id?: string }).id === jobId
                    ? {
                        ...p,
                        data: {
                          ...(p as { data: McpJobData }).data,
                          status: 'done',
                          result:
                            'Analysis complete: 3 flagged transactions, no material findings.',
                        },
                      }
                    : p,
                ),
              })),
            );
            send({ type: 'JOB_RESOLVED', jobId });
            useGlobalStore.getState().resolveJob(jobId);
          }, durationMs);
        }
      }
    },
    onError: (error) => {
      send({ type: 'STREAM_ERROR', message: error.message });
    },
  });

  // Scan for blocked / completed tool calls as they land, and mirror them
  // into the event log exactly once each (tracked via processedPartIds).
  useEffect(() => {
    const last = chat.messages[chat.messages.length - 1];
    if (!last || last.role !== 'assistant') return;
    for (const part of last.parts) {
      if (!part.type.startsWith('tool-')) continue;
      const toolPart = part as unknown as {
        type: string;
        toolCallId: string;
        state: string;
        errorText?: string;
      };
      const dedupeKey = `${toolPart.toolCallId}:${toolPart.state}`;
      if (processedPartIds.current.has(dedupeKey)) continue;

      if (toolPart.state === 'output-error') {
        processedPartIds.current.add(dedupeKey);
        send({
          type: 'TOOL_BLOCKED',
          tool: toolPart.type.replace('tool-', ''),
          reason: toolPart.errorText ?? 'blocked',
        });
      } else if (toolPart.state === 'output-available') {
        processedPartIds.current.add(dedupeKey);
        send({
          type: 'LOG',
          kind: 'tool',
          label: `Tool "${toolPart.type.replace('tool-', '')}" completed.`,
        });
      }
    }
  }, [chat.messages, send]);

  useEffect(() => {
    useGlobalStore.getState().setEventLog(chatId, machineState.context.log);
  }, [chatId, machineState.context.log]);

  const sendScenario = (text: string, scenario: ScenarioId) => {
    send({ type: 'LOG', kind: 'info', label: `Sent: "${text}"` });
    chat.sendMessage({ text, metadata: { scenario } });
  };

  return {
    chat,
    mode,
    machineState,
    jobs: machineState.context.jobs,
    log: machineState.context.log,
    requestModeChange,
    sendScenario,
  };
}
