import { useState, useEffect, useRef } from 'react';

const defaultViewBox = { minX: 0, minY: 0, width: 360, height: 320 };

function parseViewBox(svgText) {
  const m = svgText?.match(/viewBox=["']([^"']+)["']/);
  if (!m) return defaultViewBox;
  const parts = m[1].trim().split(/\s+/).map(Number);
  if (parts.length !== 4) return defaultViewBox;
  return { minX: parts[0], minY: parts[1], width: parts[2], height: parts[3] };
}

/**
 * Fallback loader when no track or track failed to load: generic track shape + moving dot.
 */
function FallbackLoader() {
  return (
    <div className="relative w-48 h-32 flex items-center justify-center">
      <svg
        className="absolute inset-0 w-full h-full text-slate-600"
        viewBox="0 0 200 120"
        fill="none"
        aria-hidden="true"
      >
        <path
          id="loader-track"
          d="M 20 60 Q 20 20 60 20 L 140 20 Q 180 20 180 60 L 180 80 Q 180 100 140 100 L 60 100 Q 20 100 20 60 Z"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
      <span
        className="absolute w-4 h-4 rounded-full bg-red-500 shadow-lg"
        style={{
          animation: 'loaderDrive 1.5s ease-in-out infinite',
        }}
        aria-hidden="true"
      />
      <style>{`
        @keyframes loaderDrive {
          0%, 100% { left: 15%; top: 50%; transform: translate(-50%, -50%); }
          25% { left: 50%; top: 18%; transform: translate(-50%, -50%); }
          50% { left: 85%; top: 50%; transform: translate(-50%, -50%); }
          75% { left: 50%; top: 82%; transform: translate(-50%, -50%); }
        }
      `}</style>
    </div>
  );
}

/**
 * Loader with selected track SVG and one car/indicator moving along that track's centreline.
 * Falls back to generic loader when trackSvgPath is missing or track cannot be loaded.
 */
export function Loader({ trackSvgPath }) {
  const [svgContent, setSvgContent] = useState(null);
  const [viewBox, setViewBox] = useState(defaultViewBox);
  const [pathLength, setPathLength] = useState(0);
  const [carPosition, setCarPosition] = useState(null);
  const containerRef = useRef(null);
  const progressRef = useRef(0);
  const rafRef = useRef(null);

  useEffect(() => {
    if (!trackSvgPath) {
      setSvgContent(null);
      return;
    }
    fetch(trackSvgPath)
      .then((r) => r.text())
      .then((text) => {
        const withCentreline = text.replace(/<path(?=\s)/i, '<path id="track-centreline"');
        setSvgContent(withCentreline);
        setViewBox(parseViewBox(text));
      })
      .catch(() => setSvgContent(null));
  }, [trackSvgPath]);

  useEffect(() => {
    if (!containerRef.current || !svgContent) return;
    const el = containerRef.current.querySelector('#track-centreline') || containerRef.current.querySelector('path');
    if (el && typeof el.getTotalLength === 'function') {
      setPathLength(el.getTotalLength());
    }
  }, [svgContent]);

  useEffect(() => {
    if (!containerRef.current || pathLength <= 0 || !svgContent) return;
    const pathEl = containerRef.current.querySelector('#track-centreline') || containerRef.current.querySelector('path');
    if (!pathEl || typeof pathEl.getPointAtLength !== 'function') return;

    const durationMs = 3000;
    const start = performance.now();

    const tick = () => {
      const elapsed = performance.now() - start;
      const progress = (elapsed % durationMs) / durationMs;
      progressRef.current = progress;
      const d = progress * pathLength;
      const point = pathEl.getPointAtLength(d);
      setCarPosition({ x: point.x, y: point.y });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [pathLength, svgContent]);

  const useFallback = !trackSvgPath || !svgContent;

  return (
    <div
      className="flex flex-col items-center justify-center gap-8 py-16 px-4"
      role="status"
      aria-live="polite"
      aria-label="Loading race"
    >
      <div className="relative w-48 h-32 flex items-center justify-center">
        {useFallback ? (
          <FallbackLoader />
        ) : (
          <>
            <div
              ref={containerRef}
              className="absolute inset-0 w-full h-full [&_svg]:w-full [&_svg]:h-full [&_svg]:object-contain text-slate-600"
              dangerouslySetInnerHTML={{ __html: svgContent }}
            />
            {carPosition != null && (
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox={`${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`}
                preserveAspectRatio="xMidYMid meet"
              >
                <circle
                  r="6"
                  cx={carPosition.x}
                  cy={carPosition.y}
                  fill="#e11d48"
                  stroke="#fff"
                  strokeWidth="1.5"
                />
              </svg>
            )}
          </>
        )}
      </div>
      <p className="text-lg font-medium text-slate-300">Loading race…</p>
    </div>
  );
}
