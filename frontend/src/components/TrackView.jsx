import { useState, useEffect, useRef, useMemo } from 'react';

/**
 * Loads track SVG from trackSvgPath; ensures centreline path (id="track-centreline" or first path).
 * Renders car markers at interpolated distanceAlongTrack using path.getPointAtLength.
 */
const defaultViewBox = { minX: 0, minY: 0, width: 360, height: 320 };

function parseViewBox(svgText) {
  const m = svgText?.match(/viewBox=["']([^"']+)["']/);
  if (!m) return defaultViewBox;
  const parts = m[1].trim().split(/\s+/).map(Number);
  if (parts.length !== 4) return defaultViewBox;
  return { minX: parts[0], minY: parts[1], width: parts[2], height: parts[3] };
}

export function TrackView({ trackSvgPath, drivers, interpolated }) {
  const [svgContent, setSvgContent] = useState(null);
  const [pathLength, setPathLength] = useState(0);
  const [viewBox, setViewBox] = useState(defaultViewBox);
  const containerRef = useRef(null);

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

  const carPositions = useMemo(() => {
    if (!containerRef.current || pathLength <= 0 || !drivers?.length) return [];
    const pathEl = containerRef.current.querySelector('#track-centreline') || containerRef.current.querySelector('path');
    if (!pathEl || typeof pathEl.getPointAtLength !== 'function') return [];

    return drivers.map((driver) => {
      const state = interpolated?.get(driver.driverId);
      const dist = state?.distanceAlongTrack ?? 0;
      const d = Math.max(0, Math.min(1, dist)) * pathLength;
      const point = pathEl.getPointAtLength(d);
      return {
        driverId: driver.driverId,
        abbreviation: driver.abbreviation,
        color: driver.color || '#e11d48',
        x: point.x,
        y: point.y,
      };
    });
  }, [drivers, interpolated, pathLength, svgContent]);

  if (!trackSvgPath) return null;

  if (!svgContent) {
    return (
      <div className="flex items-center justify-center rounded-lg bg-slate-800/50 p-8 text-slate-400">
        Loading track…
      </div>
    );
  }

  return (
    <div className="relative w-full max-w-2xl mx-auto">
      <div
        ref={containerRef}
        className="relative w-full rounded-lg overflow-hidden bg-slate-900/80 border border-slate-700"
        style={{ aspectRatio: '360/320' }}
      >
        <div
          className="absolute inset-0 w-full h-full [&_svg]:w-full [&_svg]:h-full [&_svg]:object-contain"
          dangerouslySetInnerHTML={{ __html: svgContent }}
        />
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox={`${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`}
          preserveAspectRatio="xMidYMid meet"
        >
          {carPositions.map((car) => (
            <g key={car.driverId} transform={`translate(${car.x}, ${car.y})`}>
              <circle
                r="6"
                fill={car.color}
                stroke="#fff"
                strokeWidth="1.5"
              />
              <text
                y="4"
                textAnchor="middle"
                fill="#fff"
                fontSize="6"
                fontWeight="bold"
              >
                {car.abbreviation}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
