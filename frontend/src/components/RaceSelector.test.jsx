import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RaceSelector } from './RaceSelector';

afterEach(cleanup);

describe('RaceSelector', () => {
  const defaultProps = {
    years: [2024, 2023],
    racesByYear: {
      '2024': [
        { round: 1, name: 'Bahrain Grand Prix', circuitId: 'bahrain' },
        { round: 2, name: 'Saudi Arabian GP', circuitId: 'jeddah' },
      ],
      '2023': [{ round: 1, name: 'Bahrain Grand Prix', circuitId: 'bahrain' }],
    },
    selectedYear: null,
    selectedRound: null,
    onYearChange: vi.fn(),
    onRoundChange: vi.fn(),
    loading: false,
    error: null,
  };

  it('shows loading message when loading is true', () => {
    render(<RaceSelector {...defaultProps} loading={true} />);
    expect(screen.getByText(/Loading races/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Select season year/)).not.toBeInTheDocument();
  });

  it('shows error message when error is set', () => {
    render(<RaceSelector {...defaultProps} error="Network failed" />);
    expect(screen.getByText('Network failed')).toBeInTheDocument();
  });

  it('renders year and race dropdowns with only valid combinations', async () => {
    const user = userEvent.setup();
    render(<RaceSelector {...defaultProps} selectedYear={2024} selectedRound={1} />);
    const yearSelect = screen.getByLabelText(/Select season year/);
    expect(yearSelect).toBeInTheDocument();
    expect(within(yearSelect).getAllByRole('option').map((o) => o.textContent)).toContain('2024');
    const raceButton = screen.getByRole('button', { name: /Select race|Bahrain|race/i });
    expect(raceButton).toBeInTheDocument();
    await user.click(raceButton);
    const listbox = screen.getByRole('listbox', { name: /Race/i });
    expect(listbox).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: /1\. Bahrain/ })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: /2\. Saudi/ })).toBeInTheDocument();
  });

  it('calls onYearChange and onRoundChange(null) when year is changed (no auto-select race)', async () => {
    const onYearChange = vi.fn();
    const onRoundChange = vi.fn();
    render(
      <RaceSelector
        {...defaultProps}
        selectedYear={2024}
        selectedRound={1}
        onYearChange={onYearChange}
        onRoundChange={onRoundChange}
      />
    );
    const yearSelect = screen.getByLabelText(/Select season year/);
    await userEvent.selectOptions(yearSelect, '2023');
    expect(onYearChange).toHaveBeenCalledWith(2023);
    expect(onRoundChange).toHaveBeenCalledWith(null);
  });

  it('calls onRoundChange when race is changed', async () => {
    const user = userEvent.setup();
    const onRoundChange = vi.fn();
    render(
      <RaceSelector
        {...defaultProps}
        selectedYear={2024}
        selectedRound={1}
        onRoundChange={onRoundChange}
      />
    );
    await user.click(screen.getByRole('button', { name: /Race/i }));
    const option2 = screen.getByRole('option', { name: /2\. Saudi/ });
    await user.click(option2);
    expect(onRoundChange).toHaveBeenCalledWith(2);
  });

  it('disables race dropdown when no year selected', () => {
    render(<RaceSelector {...defaultProps} selectedYear={null} />);
    const raceButton = screen.getByRole('button', { name: /Race/i });
    expect(raceButton).toBeDisabled();
  });
});
