import { useState, useEffect, useCallback } from 'react';
import { fetchRaces } from '../api/client';

/**
 * Fetches and exposes years + racesByYear; loading and error state.
 */
export function useRaces() {
  const [years, setYears] = useState([]);
  const [racesByYear, setRacesByYear] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchRaces();
      setYears(data.years ?? []);
      setRacesByYear(data.racesByYear ?? {});
    } catch (e) {
      setError(e.message || 'Failed to load races');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { years, racesByYear, loading, error, retry: load };
}
