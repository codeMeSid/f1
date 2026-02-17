import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

afterEach(cleanup);

const racesResponse = {
  years: [2024],
  racesByYear: {
    '2024': [{ round: 1, name: 'Bahrain Grand Prix', circuitId: 'bahrain' }],
  },
};

const raceResponse = {
  year: 2024,
  round: 1,
  name: 'Bahrain Grand Prix',
  trackSvgPath: '/tracks/bahrain.svg',
  durationSeconds: 100,
  drivers: [
    { driverId: 'ver', abbreviation: 'VER', color: '#0600EF' },
  ],
  positionHistory: [
    { time: 0, positions: [{ driverId: 'ver', position: 1, totalRaceTimeMs: 0, distanceAlongTrack: 0 }] },
    { time: 100, positions: [{ driverId: 'ver', position: 1, totalRaceTimeMs: 100000, distanceAlongTrack: 1 }] },
  ],
};

describe('App', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
    fetch.mockResolvedValueOnce({ ok: true, json: async () => racesResponse });
  });

  it('renders header and F1 Race Visualization title', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /f1 race visualization/i })).toBeInTheDocument();
  });

  it('shows Select a year and race when no selection and races loaded', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Select a year and race to start/)).toBeInTheDocument();
    });
  });

  it('shows loader then race view when user selects year and race', async () => {
    const user = userEvent.setup();
    const trackSvg = '<svg viewBox="0 0 360 320"><path d="M0 0 L360 320"/></svg>';
    fetch
      .mockResolvedValueOnce({ ok: true, json: async () => raceResponse })
      .mockResolvedValueOnce({ ok: true, text: async () => trackSvg })  // Loader fetches track
      .mockResolvedValueOnce({ ok: true, text: async () => trackSvg }); // TrackView fetches track
    render(<App />);
    await waitFor(() => {
      expect(screen.getByLabelText(/select season year/i)).toBeInTheDocument();
    });
    await user.selectOptions(screen.getByLabelText(/select season year/i), '2024');
    await user.click(screen.getByRole('button', { name: /race/i }));
    await user.click(screen.getByRole('option', { name: /1\. Bahrain/ }));
    await waitFor(() => {
      expect(screen.getByText(/Bahrain Grand Prix \(2024/)).toBeInTheDocument();
    });
    expect(screen.getByRole('table', { name: /race leaderboard/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /play/i })).toBeInTheDocument();
  });

  it('shows error and Retry when race fetch fails', async () => {
    const user = userEvent.setup();
    fetch
      .mockRejectedValueOnce(new Error('Network error'))  // race fetch fails
      .mockResolvedValueOnce({ ok: true, text: async () => '<svg><path d="M0 0"/></svg>' }); // Loader track SVG
    render(<App />);
    await waitFor(() => {
      expect(screen.getByLabelText(/select season year/i)).toBeInTheDocument();
    });
    await user.selectOptions(screen.getByLabelText(/select season year/i), '2024');
    await user.click(screen.getByRole('button', { name: /race/i }));
    await user.click(screen.getByRole('option', { name: /1\. Bahrain/ }));
    await waitFor(() => {
      expect(screen.getByText(/Network error/)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });
});
