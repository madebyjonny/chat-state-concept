import { useGlobalStore } from '../store/globalStore';

const KIND_ICON: Record<string, string> = {
  info: '💬',
  tool: '🔧',
  job: '⏱️',
  blocked: '⛔',
  error: '🔥',
  mode: '🔁',
};

export function EventInspector() {
  const activeChatId = useGlobalStore((s) => s.activeChatId);
  const eventLogs = useGlobalStore((s) => s.eventLogs);
  const log = (activeChatId && eventLogs[activeChatId]) || [];

  return (
    <section className="panel">
      <h2>Event Inspector</h2>
      <p className="panel-subtitle">
        This chat's domain event log — the state machine's context, not a
        console.log. Every gate, job, and error shows up here in order.
      </p>
      <div className="event-log">
        {log.length === 0 && <div className="empty-state small">No events yet.</div>}
        {[...log].reverse().map((entry) => (
          <div key={entry.id} className={`event-entry ${entry.kind}`}>
            <span className="event-icon">{KIND_ICON[entry.kind]}</span>
            <span className="event-label">{entry.label}</span>
            <span className="event-time">
              {new Date(entry.at).toLocaleTimeString()}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
