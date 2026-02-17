import { useMemo } from 'react';
import { formatRaceTime } from '../utils/interpolate';

/**
 * Leaderboard: Position | Driver abbreviation | Current total race time.
 * Sorted by interpolated total race time ascending; updates with playback.
 */
export function Leaderboard({ drivers, interpolated }) {
  const rows = useMemo(() => {
    if (!drivers?.length) return [];
    const withState = drivers.map((d) => ({
      ...d,
      state: interpolated?.get(d.driverId),
    }));
    const withTime = withState.map((r) => ({
      ...r,
      totalRaceTimeMs: r.state?.totalRaceTimeMs ?? 0,
    }));
    withTime.sort((a, b) => a.totalRaceTimeMs - b.totalRaceTimeMs);
    return withTime.map((r, index) => ({
      position: index + 1,
      abbreviation: r.abbreviation,
      totalRaceTimeMs: r.totalRaceTimeMs,
      color: r.color,
    }));
  }, [drivers, interpolated]);

  if (!drivers?.length) return null;

  return (
    <div className="rounded-lg bg-slate-800/50 border border-slate-700 overflow-hidden">
      <div className="px-4 py-2 border-b border-slate-700">
        <h2 className="text-sm font-semibold text-slate-300">Leaderboard</h2>
      </div>
      <div className="overflow-x-auto max-h-[320px] overflow-y-auto">
        <table className="w-full text-left text-sm" role="table" aria-label="Race leaderboard">
          <thead className="sticky top-0 bg-slate-800 text-slate-400">
            <tr>
              <th scope="col" className="px-4 py-2 font-medium w-20">Pos</th>
              <th scope="col" className="px-4 py-2 font-medium">Driver</th>
              <th scope="col" className="px-4 py-2 font-medium tabular-nums">Time</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.position} className="border-t border-slate-700/50 hover:bg-slate-700/30">
                <td className="px-4 py-1.5 font-medium tabular-nums">{row.position}</td>
                <td className="px-4 py-1.5 flex items-center gap-2">
                  <span
                    className="inline-block w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: row.color || '#666' }}
                    aria-hidden
                  />
                  <span className="font-medium">{row.abbreviation}</span>
                </td>
                <td className="px-4 py-1.5 tabular-nums text-slate-300">
                  {formatRaceTime(row.totalRaceTimeMs)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
