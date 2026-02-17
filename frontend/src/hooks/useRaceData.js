import { useState, useEffect, useCallback } from 'react';
import { fetchRace } from '../api/client';

/**
 * Fetches full race data when year and round are set.
 * Returns { raceData, loading, error, load }.
 */
export function useRaceData(year, round) {
  const [raceData, setRaceData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    if (year == null || round == null) {
      setRaceData(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    setRaceData(null);
    fetchRace(year, round)
      .then(setRaceData)
      .catch((e) => setError(e.message || 'Failed to load race'))
      .finally(() => setLoading(false));
  }, [year, round]);

  useEffect(() => {
    load();
  }, [load]);

  return { raceData, loading, error, retry: load };
}
