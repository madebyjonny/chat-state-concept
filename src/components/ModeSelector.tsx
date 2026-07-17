import { MODE_LABELS } from '../shared/capabilities';
import type { ChatMode } from '../shared/types';

interface Props {
  mode: ChatMode;
  active: boolean;
  locked: boolean;
  onSelect: () => void;
}

export function ModeSelector({ mode, active, locked, onSelect }: Props) {
  return (
    <button
      className={`btn mode-btn ${active ? 'active' : ''}`}
      onClick={onSelect}
      disabled={locked && !active}
      title={locked && !active ? 'Locked while a job is running for this chat' : undefined}
    >
      {MODE_LABELS[mode]}
    </button>
  );
}
