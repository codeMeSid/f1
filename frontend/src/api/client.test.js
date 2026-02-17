import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fetchRaces, fetchRace } from './client';

describe('API client', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  describe('fetchRaces', () => {
    it('returns years and racesByYear on 200', async () => {
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ years: [2024], racesByYear: { '2024': [{ round: 1, name: 'Bahrain' }] } }),
      });
      const data = await fetchRaces();
      expect(data.years).toEqual([2024]);
      expect(data.racesByYear['2024']).toHaveLength(1);
      expect(fetch).toHaveBeenCalledWith('/api/races');
    });

    it('throws with message from body.detail on non-ok', async () => {
      fetch.mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({ detail: 'Server error' }) });
      await expect(fetchRaces()).rejects.toThrow('Server error');
    });

    it('throws generic message when response has no detail', async () => {
      fetch.mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) });
      await expect(fetchRaces()).rejects.toThrow('Failed to load races (500)');
    });
  });

  describe('fetchRace', () => {
    it('calls GET /api/race with year and round and abort signal', async () => {
      fetch.mockResolvedValueOnce({ ok: true, json: async () => ({}) });
      await fetchRace(2024, 1);
      expect(fetch).toHaveBeenCalledWith(
        '/api/race?year=2024&round=1',
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      );
    });

    it('throws user-friendly message on 404', async () => {
      fetch.mockResolvedValueOnce({ ok: false, status: 404 });
      await expect(fetchRace(1990, 1)).rejects.toThrow('Race not found or no telemetry available.');
    });

    it('throws user-friendly message on 400', async () => {
      fetch.mockResolvedValueOnce({ ok: false, status: 400 });
      await expect(fetchRace(2024, 99)).rejects.toThrow('Invalid year or round.');
    });

    it('throws Request timed out when fetch is aborted', async () => {
      const controller = new AbortController();
      fetch.mockImplementationOnce(() => new Promise((_, reject) => {
        controller.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      }));
      setTimeout(() => controller.abort(), 0);
      await expect(fetchRace(2024, 1, { signal: controller.signal })).rejects.toThrow('Request timed out');
    });

    it('returns race data on 200', async () => {
      const payload = { year: 2024, round: 1, name: 'Bahrain', drivers: [], positionHistory: [] };
      fetch.mockResolvedValueOnce({ ok: true, json: async () => payload });
      const data = await fetchRace(2024, 1);
      expect(data.name).toBe('Bahrain');
      expect(data.drivers).toEqual([]);
    });
  });
});
