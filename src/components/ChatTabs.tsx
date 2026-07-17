import { useGlobalStore } from '../store/globalStore';
import { MODE_LABELS } from '../shared/capabilities';

export function ChatTabs() {
  const chats = useGlobalStore((s) => s.chats);
  const activeChatId = useGlobalStore((s) => s.activeChatId);
  const jobs = useGlobalStore((s) => s.jobs);
  const setActiveChat = useGlobalStore((s) => s.setActiveChat);
  const closeChat = useGlobalStore((s) => s.closeChat);

  const activeJobCountFor = (chatId: string) =>
    Object.values(jobs).filter((j) => j.chatId === chatId && j.status === 'queued').length;

  return (
    <nav className="chat-tabs">
      {chats.map((c) => {
        const jobCount = activeJobCountFor(c.id);
        return (
          <div
            key={c.id}
            className={`chat-tab ${c.id === activeChatId ? 'active' : ''}`}
            onClick={() => setActiveChat(c.id)}
          >
            <div className="chat-tab-title">
              {c.title}
              {jobCount > 0 && <span className="job-pulse" title={`${jobCount} job(s) running`} />}
            </div>
            <div className="chat-tab-mode">{MODE_LABELS[c.mode]}</div>
            <button
              className="chat-tab-close"
              onClick={(e) => {
                e.stopPropagation();
                closeChat(c.id);
              }}
              aria-label="Close chat"
            >
              ×
            </button>
          </div>
        );
      })}
    </nav>
  );
}
