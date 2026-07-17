import { ChatWindow } from './ChatWindow';
import { useChatSession } from '../hooks/useChatSession';

interface Props {
  chatId: string;
  hidden: boolean;
}

/**
 * Deliberately kept mounted regardless of `hidden` (just visually hidden via
 * CSS). This is what makes background job resolution real instead of faked:
 * a chat that's "in the background" is still a live component with its own
 * useChat + machine instance, so its setTimeout-driven job resolution keeps
 * running and its state keeps updating whether or not the user is looking
 * at it. Switch back to the tab and it's already up to date.
 */
export function ChatSessionMount({ chatId, hidden }: Props) {
  const session = useChatSession(chatId, 'standard');

  return (
    <div style={{ display: hidden ? 'none' : 'flex', height: '100%' }}>
      <ChatWindow chatId={chatId} session={session} />
    </div>
  );
}
