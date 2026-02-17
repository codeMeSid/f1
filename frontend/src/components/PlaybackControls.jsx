import { useCallback } from 'react';

/**
 * Play/pause and seek bar; playback drives positions and leaderboard.
 * Keyboard: space toggles play; arrow keys seek. Focus styles for a11y.
 */
export function PlaybackControls({
  currentTimeSeconds,
  durationSeconds,
  isPlaying,
  onToggle,
  onSeek,
}) {
  const duration = durationSeconds ?? 0;
  const value = Math.max(0, Math.min(duration, currentTimeSeconds ?? 0));
  const percent = duration > 0 ? (value / duration) * 100 : 0;

  const handleSeek = useCallback(
    (e) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const p = rect.width > 0 ? x / rect.width : 0;
      onSeek(p * duration);
    },
    [duration, onSeek]
  );

  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === ' ') {
        e.preventDefault();
        onToggle();
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onSeek(Math.max(0, value - 5));
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        onSeek(Math.min(duration, value + 5));
      }
    },
    [onToggle, onSeek, value, duration]
  );

  const formatTime = (s) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col gap-3 p-4 rounded-lg bg-slate-800/50 border border-slate-700">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onToggle}
          onKeyDown={handleKeyDown}
          className="focus-ring flex items-center justify-center w-12 h-12 rounded-full bg-red-600 hover:bg-red-500 text-white shrink-0"
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? (
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
              <rect x="6" y="4" width="4" height="16" />
              <rect x="14" y="4" width="4" height="16" />
            </svg>
          ) : (
            <svg className="w-6 h-6 ml-0.5" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>
        <div className="flex-1 flex items-center gap-2">
          <span className="text-sm tabular-nums text-slate-400 w-12">{formatTime(value)}</span>
          <div
            role="slider"
            tabIndex={0}
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={duration}
            aria-valuenow={value}
            className="focus-ring flex-1 h-2 rounded-full bg-slate-700 cursor-pointer"
            onClick={handleSeek}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                onSeek(Math.max(0, value - 5));
              }
              if (e.key === 'ArrowRight') {
                e.preventDefault();
                onSeek(Math.min(duration, value + 5));
              }
            }}
          >
            <div
              className="h-full rounded-full bg-red-600 transition-[width] duration-100"
              style={{ width: `${percent}%` }}
            />
          </div>
          <span className="text-sm tabular-nums text-slate-400 w-12">{formatTime(duration)}</span>
        </div>
      </div>
    </div>
  );
}
