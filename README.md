# Chat State Management — Proof of Concept

A working demo of the architecture discussed for the chat front-end rewrite:
isolated concurrent chats, streaming tool calls, async MCP-style jobs that
resolve independently of the request that started them, and mode-based
capability gating — enforced both client- and server-side from one shared
definition.

## Run it

```bash
npm install
npm run dev
```

Open the printed localhost URL. Two chats are opened for you automatically.

There is no real backend. `src/mocks/handlers.ts` intercepts `fetch('/api/chat')`
via [MSW](https://mswjs.io) in the browser and plays back one of five canned
scenarios, built using the **real** Vercel AI SDK server-side primitives
(`createUIMessageStream` / `createUIMessageStreamResponse`) — so the client is
exercising the actual wire protocol (SSE, `text-delta`, `tool-input-available`,
`data-*` parts, etc.), not a simplified stand-in.

## What to click on, to see the architecture in action

1. **Open 2-3 chats** (the `+ New chat` button). Fire "Kick off a long-running
   MCP job" in each, then switch between tabs immediately. Watch the
   **Background Jobs** panel on the right: each job resolves independently,
   4-9 seconds later, on its own timer, and patches only its own chat's
   message — even though you're looking at a different tab when it happens.
   That's the multi-chat isolation problem, solved.

2. **Switch a chat to "Compliance Review" mode**, then try "Trigger a web
   search tool call" or "Export results to an external system". The buttons
   grey out client-side (the UI won't even offer the action) — and if you
   type the word "export" as free text instead, the mock **server** rejects
   it too, with a real `tool-output-error` part. Same rule
   (`getCapabilities()` in `src/shared/capabilities.ts`), enforced twice, from
   one definition.

3. **Kick off an async job, then immediately try to switch that chat's
   mode.** The mode buttons lock with a "🔒 Mode is locked while N job(s) are
   running" note. This is a guarded transition in the state machine
   (`hasActiveJobs` guard in `src/machines/chatMachine.ts`), not a scattered
   `if` in a component — a concrete example of "some features can't happen
   while others are in flight."

4. **Watch the Event Inspector** (top-right) while doing any of the above —
   it's reading directly out of the active chat's state machine context, not
   a debug console.log. Every gate, job, and mode change is a first-class,
   timestamped entry.

5. **Trigger "Simulate a mid-stream provider error"** to see the error path:
   partial text already committed to the transcript, then a clean `error`
   status with a dismiss action — instead of a stuck spinner.

## Why it's built this way

This maps directly back to the architecture proposal:

| Concern | Where it lives |
|---|---|
| Wire protocol, streaming, message assembly | `@ai-sdk/react`'s `useChat` + `DefaultChatTransport` — we don't hand-roll this |
| Mode gating ("what's allowed right now") | `src/shared/capabilities.ts` — one pure function, used by both the mock server and the UI |
| Per-chat lifecycle, job tracking, event log | `src/machines/chatMachine.ts` — an XState actor, one instance **per chat** |
| Cross-chat isolation | Each chat tab is its own mounted component (`ChatSessionMount`) with its own `useChat` instance and its own machine actor. Nothing is keyed by a shared `state[chatId]` blob that a bug in one chat's handling could corrupt for another. |
| Async result correlation | Async MCP jobs are modeled as a `data-mcpJob` UI part keyed by job id. Resolution is a plain client-side timer that patches the message **by id** whenever it fires — proving the pattern works regardless of timing, active tab, or what else has happened since. |
| Cross-chat visibility (debug/ops view) | `src/store/globalStore.ts` — a small Zustand store, deliberately thin: it only holds the tab list and a live job index for the "Background Jobs" panel. It is NOT where message state lives. |

## What's deliberately simplified for a demo

- No real backend, model, or MCP server — all five scenarios are canned and
  keyword/metadata-selected in `src/mocks/handlers.ts`.
- No persistence — refreshing the page clears everything.
- No auth, multi-user, or real tool execution.
- The "async job" is a client-side `setTimeout`, standing in for a real
  webhook/poll/resumable-stream round trip — the important part being *how
  the result gets applied once it lands*, which is the same problem either
  way.

## Where to go next in a real build-out

- Replace the MSW handlers with a real route using the same
  `createUIMessageStream` helpers, backed by a real model + real MCP clients
  (sync and async).
- Replace the client-side job timer with a real resumable-stream reconnect
  or a webhook-fed store update, keyed the same way (by job id, patching the
  matching `data-*` part).
- Promote `src/shared/capabilities.ts` and `src/shared/types.ts` into an
  actual shared package consumed by both the front end and the backend, so
  the "one definition, enforced twice" property survives a real service
  boundary.
