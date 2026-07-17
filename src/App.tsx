import { useEffect } from 'react';
import { useGlobalStore } from './store/globalStore';
import { ChatTabs } from './components/ChatTabs';
import { ChatSessionMount } from './components/ChatSessionMount';
import { EventInspector } from './components/EventInspector';
import { BackgroundJobsPanel } from './components/BackgroundJobsPanel';

export default function App() {
  const chats = useGlobalStore((s) => s.chats);
  const activeChatId = useGlobalStore((s) => s.activeChatId);
  const addChat = useGlobalStore((s) => s.addChat);

  useEffect(() => {
    if (chats.length === 0) {
      addChat();
      addChat();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1>Chat State Management — Proof of Concept</h1>
          <p className="subtitle">
            Isolated concurrent chats · streaming tool calls · async MCP jobs ·
            mode-based capability gating — built on the Vercel AI SDK + XState
          </p>
        </div>
        <button className="btn primary" onClick={() => addChat()}>
          + New chat
        </button>
      </header>
      <div className="app-body">
        <ChatTabs />
        <main className="chat-main">
          {chats.map((c) => (
            <ChatSessionMount key={c.id} chatId={c.id} hidden={c.id !== activeChatId} />
          ))}
          {chats.length === 0 && <div className="empty-state">No chats open.</div>}
        </main>
        <aside className="side-panel">
          <EventInspector />
          <BackgroundJobsPanel />
        </aside>
      </div>
    </div>
  );
}
