import { useState } from 'react';
import type { UIMessage } from 'ai';
import type { useChatSession } from '../hooks/useChatSession';
import { getCapabilities, MODE_DESCRIPTIONS } from '../shared/capabilities';
import { DEMO_PROMPTS } from '../shared/demoPrompts';
import type { ChatMode } from '../shared/types';
import { ModeSelector } from './ModeSelector';
import { MessagePart } from './MessagePart';

interface Props {
  chatId: string;
  session: ReturnType<typeof useChatSession>;
}

const MODES: ChatMode[] = ['standard', 'compliance-review', 'offline'];

export function ChatWindow({ session }: Props) {
  const { chat, mode, jobs, requestModeChange, sendScenario } = session;
  const [input, setInput] = useState('');
  const caps = getCapabilities(mode);
  const busy = chat.status === 'submitted' || chat.status === 'streaming';

  const submitFreeText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || busy) return;
    sendScenario(input.trim(), 'plain'); // server will infer the real scenario from keywords
    setInput('');
  };

  return (
    <div className="chat-window">
      <div className="chat-window-header">
        <div className="mode-row">
          {MODES.map((m) => (
            <ModeSelector
              key={m}
              mode={m}
              active={mode === m}
              locked={jobs.length > 0}
              onSelect={() => requestModeChange(m)}
            />
          ))}
        </div>
        <p className="mode-description">{MODE_DESCRIPTIONS[mode]}</p>
        {jobs.length > 0 && (
          <p className="mode-lock-note">
            🔒 Mode is locked while {jobs.length} job(s) are running for this chat.
          </p>
        )}
      </div>

      <div className="message-list">
        {chat.messages.length === 0 && (
          <div className="empty-state">
            Pick a demo prompt below, or type your own message.
          </div>
        )}
        {chat.messages.map((m: UIMessage) => (
          <div key={m.id} className={`message-row ${m.role}`}>
            <div className="message-role">{m.role === 'user' ? 'You' : 'Assistant'}</div>
            <div className="message-bubble">
              {m.parts.map((part, i) => (
                <MessagePart key={i} part={part} />
              ))}
            </div>
          </div>
        ))}
        {chat.status === 'submitted' && (
          <div className="message-row assistant">
            <div className="message-role">Assistant</div>
            <div className="message-bubble muted">thinking…</div>
          </div>
        )}
        {chat.status === 'error' && (
          <div className="error-banner">
            Stream ended in an error state{chat.error ? `: ${chat.error.message}` : ''}.{' '}
            <button className="btn small" onClick={() => chat.clearError()}>
              Dismiss
            </button>
          </div>
        )}
      </div>

      <div className="demo-prompts">
        {DEMO_PROMPTS.map((p) => {
          const disabled =
            busy || (p.requiresCapability ? !caps[p.requiresCapability] : false);
          return (
            <button
              key={p.id}
              className="btn demo-prompt"
              disabled={disabled}
              title={p.hint}
              onClick={() => sendScenario(p.text, p.scenario)}
            >
              {p.label}
              {p.requiresCapability && !caps[p.requiresCapability] && (
                <span className="badge blocked-badge">blocked in this mode</span>
              )}
            </button>
          );
        })}
      </div>

      <form className="composer" onSubmit={submitFreeText}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a free-form message (try the word 'export' while in Compliance Review mode)…"
          disabled={busy}
        />
        <button className="btn primary" type="submit" disabled={busy || !input.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}
