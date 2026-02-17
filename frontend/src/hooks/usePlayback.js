import { useState, useEffect, useRef, useCallback } from 'react';
import { interpolateAtTime } from '../utils/interpolate';

/**
 * Playback state and controls.
 * - currentTimeSeconds in [0, durationSeconds]
 * - isPlaying, play/pause, seek
 * - interpolated state at current time (for leaderboard and car positions)
 */
export function usePlayback(durationSeconds, positionHistory) {
  const [currentTimeSeconds, setCurrentTimeSeconds] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const rafRef = useRef(null);
  const lastTickRef = useRef(0);
  const duration = durationSeconds ?? 0;

  const clamp = useCallback((t) => Math.max(0, Math.min(duration, t)), [duration]);

  const seek = useCallback(
    (t) => setCurrentTimeSeconds(clamp(t)),
    [clamp]
  );

  useEffect(() => {
    if (!isPlaying || duration <= 0) return;
    const tick = (now) => {
      const dt = (now - lastTickRef.current) / 1000;
      lastTickRef.current = now;
      setCurrentTimeSeconds((prev) => {
        const next = prev + dt;
        if (next >= duration) {
          setIsPlaying(false);
          return duration;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    lastTickRef.current = performance.now();
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, duration]);

  const interpolated = interpolateAtTime(positionHistory ?? [], currentTimeSeconds);

  return {
    currentTimeSeconds,
    durationSeconds: duration,
    isPlaying,
    play: () => setIsPlaying(true),
    pause: () => setIsPlaying(false),
    toggle: () => setIsPlaying((p) => !p),
    seek,
    interpolated,
  };
}
