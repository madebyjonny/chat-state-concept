import { useEffect, useState } from 'react';
import { useGlobalStore } from '../store/globalStore';

export function BackgroundJobsPanel() {
  const jobs = useGlobalStore((s) => s.jobs);
  const chats = useGlobalStore((s) => s.chats);
  const setActiveChat = useGlobalStore((s) => s.setActiveChat);
  const jobList = Object.values(jobs).sort((a, b) => b.startedAt - a.startedAt);
  const hasQueued = jobList.some((j) => j.status === 'queued');

  // Force a re-render every 400ms so progress bars visibly move — the jobs
  // themselves resolve via their own independent setTimeout, this tick is
  // purely cosmetic for the progress fill.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!hasQueued) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 400);
    return () => window.clearInterval(id);
  }, [hasQueued]);

  return (
    <section className="panel">
      <h2>Background Jobs (all chats)</h2>
      <p className="panel-subtitle">
        Proves isolation: kick off async jobs in several chats at once,
        switch away, and watch them resolve independently — each patches only
        its own chat's message, correlated by job id.
      </p>
      <div className="job-list">
        {jobList.length === 0 && <div className="empty-state small">No jobs yet.</div>}
        {jobList.map((job) => {
          const chatTitle = chats.find((c) => c.id === job.chatId)?.title ?? job.chatId;
          const elapsed = Date.now() - job.startedAt;
          const pct = Math.min(100, Math.round((elapsed / job.durationMs) * 100));
          return (
            <button
              key={job.id}
              className={`job-row ${job.status}`}
              onClick={() => setActiveChat(job.chatId)}
              title="Jump to this chat"
            >
              <div className="job-row-top">
                <span>{job.label}</span>
                <span className="job-row-chat">{chatTitle}</span>
              </div>
              <div className="job-progress-track">
                <div
                  className="job-progress-fill"
                  style={{ width: `${job.status === 'done' ? 100 : pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
