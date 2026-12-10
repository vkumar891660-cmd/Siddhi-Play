import { Moon, X } from 'lucide-react';
import { formatDuration } from './TrackRow';

interface SleepTimerModalProps {
  isOpen: boolean;
  secondsLeft: number | null;
  onClose: () => void;
  onSelectMinutes: (minutes: number | null) => void;
}

const TIMER_OPTIONS = [
  { label: 'Off', minutes: null },
  { label: '5 min', minutes: 5 },
  { label: '15 min', minutes: 15 },
  { label: '30 min', minutes: 30 },
  { label: '45 min', minutes: 45 },
  { label: '60 min', minutes: 60 },
];

export function SleepTimerModal({
  isOpen,
  secondsLeft,
  onClose,
  onSelectMinutes,
}: SleepTimerModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sleep Timer"
    >
      <div className="glass-surface w-full max-w-sm rounded-3xl p-6 text-slate-900 dark:text-slate-100 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Moon className="w-5 h-5 text-sky-500" />
            <h2 className="text-lg font-semibold">Sleep Timer</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800/70"
            aria-label="Close sleep timer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          {secondsLeft !== null
            ? `Music will fade out and pause in ${formatDuration(secondsLeft)}.`
            : 'Automatically fade out and pause playback after a set duration.'}
        </p>

        <div className="grid grid-cols-3 gap-2.5">
          {TIMER_OPTIONS.map((opt) => {
            const isOffActive = opt.minutes === null && secondsLeft === null;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => {
                  onSelectMinutes(opt.minutes);
                  onClose();
                }}
                className={`min-h-[44px] rounded-2xl text-sm font-medium transition-colors ${
                  isOffActive
                    ? 'btn-3d-primary text-white'
                    : 'btn-3d-glass hover:border-blue-400/50'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
