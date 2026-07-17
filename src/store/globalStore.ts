import { create } from 'zustand';
import { nanoid } from 'nanoid';
import type { ChatEventLogEntry, ChatMode, JobRecord } from '../shared/types';

// This store is deliberately thin. It is NOT where message content or chat
// state lives — that lives inside each chat's own useChat()/XState instance.
// This store only holds the cross-cutting, "view across all chats" data:
// the list of open chat tabs, and a live index of jobs in flight anywhere in
// the app. It exists purely so the UI can render a "Background Jobs" panel
// that proves chats are running concurrently and staying isolated.

export interface ChatSession {
  id: string;
  title: string;
  mode: ChatMode;
  createdAt: number;
}

interface GlobalState {
  chats: ChatSession[];
  activeChatId: string | null;
  jobs: Record<string, JobRecord>;
  eventLogs: Record<string, ChatEventLogEntry[]>;
  addChat: () => string;
  closeChat: (id: string) => void;
  setActiveChat: (id: string) => void;
  setChatMode: (id: string, mode: ChatMode) => void;
  registerJob: (job: JobRecord) => void;
  resolveJob: (jobId: string) => void;
  setEventLog: (chatId: string, log: ChatEventLogEntry[]) => void;
}

let chatCounter = 0;

export const useGlobalStore = create<GlobalState>((set) => ({
  chats: [],
  activeChatId: null,
  jobs: {},
  eventLogs: {},
  addChat: () => {
    const id = nanoid();
    chatCounter += 1;
    const title = `Chat ${chatCounter}`;
    set((s) => ({
      chats: [...s.chats, { id, title, mode: 'standard', createdAt: Date.now() }],
      activeChatId: id,
    }));
    return id;
  },
  closeChat: (id) =>
    set((s) => {
      const chats = s.chats.filter((c) => c.id !== id);
      const activeChatId =
        s.activeChatId === id ? chats[chats.length - 1]?.id ?? null : s.activeChatId;
      return { chats, activeChatId };
    }),
  setActiveChat: (id) => set({ activeChatId: id }),
  setChatMode: (id, mode) =>
    set((s) => ({
      chats: s.chats.map((c) => (c.id === id ? { ...c, mode } : c)),
    })),
  registerJob: (job) =>
    set((s) => ({ jobs: { ...s.jobs, [job.id]: job } })),
  resolveJob: (jobId) =>
    set((s) => {
      const existing = s.jobs[jobId];
      if (!existing) return s;
      return {
        jobs: { ...s.jobs, [jobId]: { ...existing, status: 'done' } },
      };
    }),
  setEventLog: (chatId, log) =>
    set((s) => ({ eventLogs: { ...s.eventLogs, [chatId]: log } })),
}));
