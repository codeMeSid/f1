import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';
import { Leaderboard } from './Leaderboard';

afterEach(cleanup);

describe('Leaderboard', () => {
  it('renders nothing when drivers is empty (F5)', () => {
    const { container } = render(<Leaderboard drivers={[]} interpolated={new Map()} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders table with Position | Driver abbreviation | Time columns', () => {
    const drivers = [
      { driverId: 'ver', abbreviation: 'VER', color: '#0600EF' },
      { driverId: 'per', abbreviation: 'PER', color: '#fff' },
    ];
    const interpolated = new Map([
      ['ver', { position: 1, totalRaceTimeMs: 100000, distanceAlongTrack: 0.5 }],
      ['per', { position: 2, totalRaceTimeMs: 101000, distanceAlongTrack: 0.48 }],
    ]);
    render(<Leaderboard drivers={drivers} interpolated={interpolated} />);
    expect(screen.getByRole('table', { name: /race leaderboard/i })).toBeInTheDocument();
    expect(screen.getByText('Pos')).toBeInTheDocument();
    expect(screen.getByText('Driver')).toBeInTheDocument();
    expect(screen.getByText('Time')).toBeInTheDocument();
    expect(screen.getByText('VER')).toBeInTheDocument();
    expect(screen.getByText('PER')).toBeInTheDocument();
    expect(screen.getByText('01:40.000')).toBeInTheDocument();
    expect(screen.getByText('01:41.000')).toBeInTheDocument();
  });

  it('sorts rows by total race time ascending (position order)', () => {
    const drivers = [
      { driverId: 'a', abbreviation: 'A' },
      { driverId: 'b', abbreviation: 'B' },
    ];
    const interpolated = new Map([
      ['a', { totalRaceTimeMs: 120000 }],
      ['b', { totalRaceTimeMs: 100000 }],
    ]);
    render(<Leaderboard drivers={drivers} interpolated={interpolated} />);
    const table = screen.getByRole('table', { name: /race leaderboard/i });
    const dataRows = within(table).getAllByRole('row').slice(1);
    expect(dataRows).toHaveLength(2);
    expect(dataRows[0]).toHaveTextContent('B');
    expect(dataRows[1]).toHaveTextContent('A');
  });
});
