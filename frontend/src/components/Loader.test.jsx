import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { Loader } from './Loader';

afterEach(cleanup);

describe('Loader', () => {
  it('has role status and aria-label for loading race', () => {
    render(<Loader />);
    const status = screen.getByRole('status', { name: /loading race/i });
    expect(status).toBeInTheDocument();
  });

  it('shows Loading race… text (F2: centered loading message)', () => {
    render(<Loader />);
    expect(screen.getAllByText(/Loading race…/)[0]).toBeInTheDocument();
  });

  it('includes track outline SVG (F2: F1 car outline as track)', () => {
    const { container } = render(<Loader />);
    const svg = container.querySelector('svg');
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('viewBox', '0 0 200 120');
    expect(container.querySelector('#loader-track')).toBeInTheDocument();
  });

  it('includes car element (F2: one car animates along it)', () => {
    const { container } = render(<Loader />);
    const car = container.querySelector('.bg-red-500.rounded-full');
    expect(car).toBeInTheDocument();
  });
});
