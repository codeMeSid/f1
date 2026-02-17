import f1CarSvg from '../assets/f1_car.svg';

/**
 * F1 car + "F1" text watermark for the empty state (no race selected).
 * Uses the f1_car.svg asset; fills the remaining space with a subtle branded visual.
 */
export function Watermark() {
  return (
    <div
      className="flex-1 flex flex-col items-center justify-center min-h-[280px] py-12 px-4 select-none pointer-events-none"
      aria-hidden="true"
    >
      <div className="relative flex flex-col items-center justify-center gap-6 opacity-[0.12]">
        <img
          src={f1CarSvg}
          alt=""
          className="w-64 h-24 md:w-80 md:h-28 object-contain text-slate-400"
          aria-hidden="true"
        />
        <span
          className="text-7xl md:text-8xl font-bold tracking-[0.3em] text-slate-400 font-sans"
          style={{ fontFamily: 'var(--font-sans), Orbitron, system-ui, sans-serif' }}
        >
          F1
        </span>
      </div>
    </div>
  );
}
