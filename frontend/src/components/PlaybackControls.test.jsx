import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlaybackControls } from './PlaybackControls';

afterEach(cleanup);

describe('PlaybackControls', () => {
  const defaultProps = {
    currentTimeSeconds: 60,
    durationSeconds: 300,
    isPlaying: false,
    onToggle: vi.fn(),
    onSeek: vi.fn(),
  };

  it('shows Play button when not playing (F4: play/pause)', () => {
    render(<PlaybackControls {...defaultProps} />);
    expect(screen.getByRole('button', { name: /play/i })).toBeInTheDocument();
  });

  it('shows Pause button when playing', () => {
    render(<PlaybackControls {...defaultProps} isPlaying={true} />);
    expect(screen.getByRole('button', { name: /pause/i })).toBeInTheDocument();
  });

  it('calls onToggle when play button is clicked', async () => {
    const onToggle = vi.fn();
    render(<PlaybackControls {...defaultProps} onToggle={onToggle} />);
    const playButtons = screen.getAllByRole('button', { name: /play/i });
    await userEvent.click(playButtons[0]);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('seek slider has correct aria attributes for accessibility', () => {
    render(<PlaybackControls {...defaultProps} />);
    const sliders = screen.getAllByRole('slider', { name: /seek/i });
    const slider = sliders[0];
    expect(slider).toHaveAttribute('aria-valuemin', '0');
    expect(slider).toHaveAttribute('aria-valuemax', '300');
    expect(slider).toHaveAttribute('aria-valuenow', '60');
  });

  it('displays current and total time', () => {
    render(<PlaybackControls {...defaultProps} />);
    expect(screen.getAllByText('1:00')[0]).toBeInTheDocument();
    expect(screen.getAllByText('5:00')[0]).toBeInTheDocument();
  });
});
