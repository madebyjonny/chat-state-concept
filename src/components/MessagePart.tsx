interface McpJobData {
  status: 'queued' | 'done';
  label: string;
  etaSeconds?: number;
  result?: string;
}

// The AI SDK types UIMessage parts as a big discriminated union. For a demo
// harness it's simplest to widen to a loose shape here rather than thread
// the full generic through every component — the runtime `type` field is
// what actually drives rendering.
interface LoosePart {
  type: string;
  text?: string;
  toolCallId?: string;
  state?: string;
  input?: unknown;
  output?: unknown;
  errorText?: string;
  id?: string;
  data?: unknown;
}

export function MessagePart({ part }: { part: LoosePart }) {
  if (part.type === 'text') {
    return <p className="text-part">{part.text}</p>;
  }

  if (part.type === 'step-start') {
    return null;
  }

  if (part.type === 'data-mcpJob') {
    const data = part.data as McpJobData;
    return (
      <div className={`job-card ${data.status}`}>
        <div className="job-card-header">
          <span className="job-dot" />
          <strong>{data.label}</strong>
          <span className="job-status">{data.status}</span>
        </div>
        {data.status === 'queued' && (
          <p className="job-eta">Est. {data.etaSeconds}s — resolves independently of this request.</p>
        )}
        {data.status === 'done' && <p className="job-result">{data.result}</p>}
      </div>
    );
  }

  if (part.type.startsWith('tool-')) {
    const toolName = part.type.replace('tool-', '');
    const isError = part.state === 'output-error';
    return (
      <div className={`tool-card ${isError ? 'error' : ''}`}>
        <div className="tool-card-header">
          <span className="tool-icon">{isError ? '⛔' : '🔧'}</span>
          <strong>{toolName}</strong>
          <span className="tool-state">{part.state}</span>
        </div>
        {part.state === 'output-error' && (
          <p className="tool-error-text">{part.errorText}</p>
        )}
        {part.state === 'output-available' && (
          <pre className="tool-output">{JSON.stringify(part.output, null, 2)}</pre>
        )}
      </div>
    );
  }

  return null;
}
