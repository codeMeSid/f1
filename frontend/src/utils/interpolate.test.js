import { describe, it, expect } from 'vitest';
import { interpolateAtTime, formatRaceTime } from './interpolate';

describe('interpolateAtTime', () => {
  const positionHistory = [
    { time: 0, positions: [{ driverId: 'a', position: 1, totalRaceTimeMs: 0, distanceAlongTrack: 0 }, { driverId: 'b', position: 2, totalRaceTimeMs: 0, distanceAlongTrack: 0 }] },
    { time: 10, positions: [{ driverId: 'a', position: 1, totalRaceTimeMs: 10000, distanceAlongTrack: 0.1 }, { driverId: 'b', position: 2, totalRaceTimeMs: 10200, distanceAlongTrack: 0.09 }] },
  ];

  it('returns empty Map when positionHistory is empty', () => {
    expect(interpolateAtTime([], 5).size).toBe(0);
    expect(interpolateAtTime(null, 5).size).toBe(0);
  });

  it('returns driver state at exact snapshot time', () => {
    const result = interpolateAtTime(positionHistory, 0);
    expect(result.get('a')).toEqual({ position: 1, totalRaceTimeMs: 0, distanceAlongTrack: 0 });
    expect(result.get('b')).toEqual({ position: 2, totalRaceTimeMs: 0, distanceAlongTrack: 0 });
  });

  it('interpolates between two snapshots', () => {
    const result = interpolateAtTime(positionHistory, 5);
    expect(result.get('a').position).toBe(1);
    expect(result.get('a').totalRaceTimeMs).toBe(5000);
    expect(result.get('a').distanceAlongTrack).toBe(0.05);
    expect(result.get('b').totalRaceTimeMs).toBe(5100);
  });

  it('clamps distanceAlongTrack to [0, 1]', () => {
    const hist = [
      { time: 0, positions: [{ driverId: 'x', position: 1, totalRaceTimeMs: 0, distanceAlongTrack: -0.1 }] },
      { time: 1, positions: [{ driverId: 'x', position: 1, totalRaceTimeMs: 1000, distanceAlongTrack: 1.2 }] },
    ];
    const result = interpolateAtTime(hist, 0.5);
    expect(result.get('x').distanceAlongTrack).toBeGreaterThanOrEqual(0);
    expect(result.get('x').distanceAlongTrack).toBeLessThanOrEqual(1);
  });
});

describe('formatRaceTime', () => {
  it('formats zero as 00:00.000', () => {
    expect(formatRaceTime(0)).toBe('00:00.000');
  });

  it('formats minutes and seconds with milliseconds', () => {
    expect(formatRaceTime(65000)).toBe('01:05.000');
    expect(formatRaceTime(125500)).toBe('02:05.500');
  });

  it('returns placeholder for null or NaN', () => {
    expect(formatRaceTime(null)).toBe('--:--.---');
    expect(formatRaceTime(NaN)).toBe('--:--.---');
  });

  it('floors milliseconds and handles large values', () => {
    expect(formatRaceTime(3661000)).toBe('61:01.000');
  });
});
