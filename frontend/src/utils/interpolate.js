/**
 * Interpolate driver state at a given time from positionHistory.
 * positionHistory is time-ordered; we find the two snapshots around currentTime
 * and linearly interpolate position, totalRaceTimeMs, and distanceAlongTrack.
 *
 * @param {{ time: number, positions: Array<{ driverId: string, position: number, totalRaceTimeMs: number, distanceAlongTrack: number }> }[]} positionHistory
 * @param {number} currentTimeSeconds
 * @returns {Map<string, { position: number, totalRaceTimeMs: number, distanceAlongTrack: number }>}
 */
export function interpolateAtTime(positionHistory, currentTimeSeconds) {
  const result = new Map();
  if (!positionHistory?.length) return result;

  const times = positionHistory.map((e) => e.time);
  let i = 0;
  while (i < times.length && times[i] <= currentTimeSeconds) i++;
  const after = Math.min(i, times.length - 1);
  const before = Math.max(0, after - 1);
  const t0 = positionHistory[before].time;
  const t1 = positionHistory[after].time;
  const frac = t0 === t1 ? 1 : (currentTimeSeconds - t0) / (t1 - t0);

  const drivers = new Set();
  positionHistory[before].positions.forEach((p) => drivers.add(p.driverId));
  positionHistory[after].positions.forEach((p) => drivers.add(p.driverId));

  for (const driverId of drivers) {
    const p0 = positionHistory[before].positions.find((p) => p.driverId === driverId);
    const p1 = positionHistory[after].positions.find((p) => p.driverId === driverId);
    const a = p0 || p1;
    const b = p1 || p0;
    if (!a) continue;
    result.set(driverId, {
      position: Math.round((a.position ?? 0) * (1 - frac) + (b.position ?? 0) * frac),
      totalRaceTimeMs: (a.totalRaceTimeMs ?? 0) * (1 - frac) + (b.totalRaceTimeMs ?? 0) * frac,
      distanceAlongTrack: Math.max(0, Math.min(1, (a.distanceAlongTrack ?? 0) * (1 - frac) + (b.distanceAlongTrack ?? 0) * frac)),
    });
  }
  return result;
}

/**
 * Format total race time as MM:SS.mmm
 * @param {number} totalRaceTimeMs
 * @returns {string}
 */
export function formatRaceTime(totalRaceTimeMs) {
  if (totalRaceTimeMs == null || Number.isNaN(totalRaceTimeMs)) return '--:--.---';
  const ms = Math.max(0, Math.floor(totalRaceTimeMs));
  const s = Math.floor(ms / 1000) % 60;
  const m = Math.floor(ms / 60000);
  const frac = ms % 1000;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(frac).padStart(3, '0')}`;
}
