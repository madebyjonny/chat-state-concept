import { http, HttpResponse } from 'msw';
import {
  createUIMessageStream,
  createUIMessageStreamResponse,
  type UIMessageStreamWriter,
} from 'ai';
import { nanoid } from 'nanoid';
import { getCapabilities } from '../shared/capabilities';
import type { ChatMode, ScenarioId } from '../shared/types';

// ---------------------------------------------------------------------------
// This file plays the role of the real backend. Every response is built with
// the SAME `createUIMessageStream` / `createUIMessageStreamResponse` helpers
// you'd use in a real Next.js/Node route — MSW just intercepts the fetch and
// hands back what a real server would produce. That means the client harness
// (useChat + DefaultChatTransport) is exercising the real wire protocol, not
// a fake shortcut.
// ---------------------------------------------------------------------------

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function streamAssistantText(
  writer: UIMessageStreamWriter,
  text: string,
) {
  const id = nanoid();
  writer.write({ type: 'text-start', id });
  const words = text.split(' ');
  for (let i = 0; i < words.length; i++) {
    await wait(35 + Math.random() * 45);
    writer.write({
      type: 'text-delta',
      id,
      delta: i === 0 ? words[i] : ' ' + words[i],
    });
  }
  writer.write({ type: 'text-end', id });
}

/** Infers a scenario from free-typed text when no explicit metadata is present. */
function inferScenario(text: string): ScenarioId {
  const t = text.toLowerCase();
  if (t.includes('export')) return 'export';
  if (t.includes('deep') || t.includes('mcp') || t.includes('analysis'))
    return 'async-mcp';
  if (t.includes('search') || t.includes('headline')) return 'web-search';
  if (t.includes('fail') || t.includes('error')) return 'transient-error';
  return 'plain';
}

async function runBlockedTool(
  writer: UIMessageStreamWriter,
  opts: { toolName: string; input: unknown; reason: string },
) {
  const toolCallId = nanoid();
  writer.write({
    type: 'tool-input-available',
    toolCallId,
    toolName: opts.toolName,
    input: opts.input,
  });
  writer.write({
    type: 'tool-output-error',
    toolCallId,
    errorText: opts.reason,
  });
  await streamAssistantText(
    writer,
    `I can't do that right now — ${opts.reason} If you need this, switch to Standard mode first.`,
  );
}

async function runWebSearch(writer: UIMessageStreamWriter, query: string) {
  const toolCallId = nanoid();
  writer.write({
    type: 'tool-input-available',
    toolCallId,
    toolName: 'web_search',
    input: { query },
  });
  await wait(700);
  writer.write({
    type: 'tool-output-available',
    toolCallId,
    output: {
      results: [
        { title: 'Enterprise AI adoption accelerates in Q3', url: '#' },
        { title: 'New MCP tooling standards proposed', url: '#' },
        { title: 'Vendors race to ship agentic features', url: '#' },
      ],
    },
  });
  await streamAssistantText(
    writer,
    'Based on those results: enterprise AI adoption is accelerating, new MCP tooling standards are emerging, and most vendors are racing to ship agentic features. Treat this as a mocked summary — this demo has no real network access.',
  );
}

async function runAsyncMcpJob(writer: UIMessageStreamWriter) {
  const jobId = nanoid();
  const etaSeconds = 4 + Math.floor(Math.random() * 5); // 4-8s, randomized per call
  // A persistent data part, keyed by id. The client will later patch this
  // SAME part (by id) once the "job" resolves, entirely independently of
  // this HTTP request's lifecycle — that's the whole point of the demo.
  writer.write({
    type: 'data-mcpJob',
    id: jobId,
    data: {
      status: 'queued',
      label: 'Deep compliance analysis',
      etaSeconds,
    },
  });
  await streamAssistantText(
    writer,
    `Kicked off the deep compliance analysis (job ${jobId.slice(
      0,
      6,
    )}). This typically takes a while — I'll update this message in place when it's done. You're free to keep chatting or switch tabs in the meantime.`,
  );
}

async function runExport(writer: UIMessageStreamWriter) {
  const toolCallId = nanoid();
  writer.write({
    type: 'tool-input-available',
    toolCallId,
    toolName: 'export_to_external_system',
    input: { target: 'case-management-system' },
  });
  await wait(900);
  writer.write({
    type: 'tool-output-available',
    toolCallId,
    output: { status: 'exported', recordCount: 128 },
  });
  await streamAssistantText(
    writer,
    'Exported 128 records to the external case-management system.',
  );
}

async function runTransientError(writer: UIMessageStreamWriter) {
  const id = nanoid();
  writer.write({ type: 'text-start', id });
  writer.write({ type: 'text-delta', id, delta: 'Let me pull that together' });
  await wait(500);
  writer.write({ type: 'text-delta', id, delta: '... calling the provider now' });
  await wait(500);
  writer.write({ type: 'text-end', id });
  writer.write({
    type: 'error',
    errorText: 'Upstream model provider timed out (simulated failure).',
  });
}

export const handlers = [
  http.post('/api/chat', async ({ request }) => {
    const body = (await request.json()) as {
      messages: Array<{
        role: string;
        parts: Array<{ type: string; text?: string }>;
        metadata?: { scenario?: ScenarioId };
      }>;
      mode?: ChatMode;
    };

    const mode: ChatMode = body.mode ?? 'standard';
    const caps = getCapabilities(mode);

    const lastUser = [...body.messages].reverse().find((m) => m.role === 'user');
    const lastUserText =
      lastUser?.parts?.find((p) => p.type === 'text')?.text ?? '';
    const scenario: ScenarioId =
      lastUser?.metadata?.scenario ?? inferScenario(lastUserText);

    const stream = createUIMessageStream({
      execute: async ({ writer }) => {
        writer.write({ type: 'start' });
        writer.write({ type: 'start-step' });

        switch (scenario) {
          case 'web-search':
            if (!caps.webSearchEnabled) {
              await runBlockedTool(writer, {
                toolName: 'web_search',
                input: { query: lastUserText },
                reason: `web search is disabled in "${mode}" mode.`,
              });
            } else {
              await runWebSearch(writer, lastUserText);
            }
            break;

          case 'async-mcp':
            if (!caps.mcpAsyncEnabled) {
              await runBlockedTool(writer, {
                toolName: 'mcp_deep_analysis',
                input: { scope: 'last-quarter' },
                reason: `async MCP jobs are disabled in "${mode}" mode.`,
              });
            } else {
              await runAsyncMcpJob(writer);
            }
            break;

          case 'export':
            if (!caps.exportEnabled) {
              await runBlockedTool(writer, {
                toolName: 'export_to_external_system',
                input: { target: 'case-management-system' },
                reason: `export is disabled in "${mode}" mode.`,
              });
            } else {
              await runExport(writer);
            }
            break;

          case 'transient-error':
            await runTransientError(writer);
            break;

          case 'plain':
          default:
            await streamAssistantText(
              writer,
              'A state machine is a model where a system can only be in one of a finite set of states at a time, moving between them via well-defined transitions. It replaces scattered boolean flags with an explicit, inspectable map of what can happen next.',
            );
        }

        writer.write({ type: 'finish-step' });
        writer.write({ type: 'finish' });
      },
      onError: (error) => (error instanceof Error ? error.message : 'Unknown error'),
    });

    return createUIMessageStreamResponse({ stream });
  }),

  // Fallback so any unexpected request doesn't hang the demo silently.
  http.post('*', () => HttpResponse.json({ error: 'unhandled in demo' }, { status: 404 })),
];
