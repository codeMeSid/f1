const API_BASE = '/api';

/**
 * @typedef {Object} RaceSummary
 * @property {number} round
 * @property {string} name
 * @property {string} circuitId
 * @property {string} country
 * @property {string} raceDate
 */

/**
 * @typedef {Object} RacesResponse
 * @property {number[]} years
 * @property {Record<string, RaceSummary[]>} racesByYear
 */

/**
 * @typedef {Object} Driver
 * @property {string} driverId
 * @property {string} abbreviation
 * @property {string} number
 * @property {string} teamName
 * @property {string} color
 */

/**
 * @typedef {Object} PositionSnapshot
 * @property {string} driverId
 * @property {number} position
 * @property {number} totalRaceTimeMs
 * @property {number} distanceAlongTrack
 */

/**
 * @typedef {Object} PositionHistoryEntry
 * @property {number} time
 * @property {PositionSnapshot[]} positions
 */

/**
 * @typedef {Object} RaceData
 * @property {number} year
 * @property {number} round
 * @property {string} name
 * @property {string} circuitId
 * @property {string} trackSvgPath
 * @property {string} sessionStartTime
 * @property {number} durationSeconds
 * @property {Driver[]} drivers
 * @property {PositionHistoryEntry[]} positionHistory
 */

/**
 * Fetch available years and races.
 * @returns {Promise<RacesResponse>}
 */
export async function fetchRaces() {
  const res = await fetch(`${API_BASE}/races`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const message = body?.detail || `Failed to load races (${res.status})`;
    throw new Error(message);
  }
  return res.json();
}

/** Default timeout for race request (ms). */
const RACE_REQUEST_TIMEOUT_MS = 30_000;

/**
 * Fetch full race data for playback.
 * Uses AbortController for request timeout; on timeout throws Error('Request timed out').
 * @param {number} year
 * @param {number} round
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<RaceData>}
 */
export async function fetchRace(year, round, options = {}) {
  const params = new URLSearchParams({ year: String(year), round: String(round) });
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), RACE_REQUEST_TIMEOUT_MS);
  const signal = options.signal ?? controller.signal;

  try {
    const res = await fetch(`${API_BASE}/race?${params}`, { signal });
    clearTimeout(timeoutId);
    if (!res.ok) {
      if (res.status === 504 || res.status === 503) throw new Error('Request timed out');
      if (res.status === 404) throw new Error('Race not found or no telemetry available.');
      if (res.status === 400) throw new Error('Invalid year or round.');
      const body = await res.json().catch(() => ({}));
      throw new Error(body?.detail || `Failed to load race (${res.status})`);
    }
    return res.json();
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') throw new Error('Request timed out');
    throw err;
  }
}
