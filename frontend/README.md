# F1 Race Visualization — Frontend

Single-page app: select year and race, then watch a simulated race on the track with playback and leaderboard.

- **Stack:** Vite, React 19, Tailwind CSS 4
- **API:** `GET /api/races`, `GET /api/race?year=&round=` (see [BACKEND_SPEC.md](../docs/BACKEND_SPEC.md))

## Setup

```bash
npm install
```

## Run

```bash
npm run dev
```

With the backend running (e.g. on port 8000), the dev server proxies `/api` and `/tracks` to it (see `vite.config.js`).

## Test

```bash
npm run test        # run once
npm run test:watch  # watch mode
```

Uses Vitest and React Testing Library. Covers: API client (with mocked fetch), interpolation utils, RaceSelector, Loader, Leaderboard, PlaybackControls, and App flow (year/race selection → loader → race view, error + Retry).

## Build

```bash
npm run build
npm run preview   # serve dist
```

## Features

- **Year + race selection** — Dropdowns with valid combinations from the API
- **Loader** — F1-style track outline and “Loading race…” while race data loads
- **Track view** — Track SVG from `trackSvgPath`; cars placed using `distanceAlongTrack` on the centreline path
- **Playback** — Play/pause and seek bar; time in `[0, durationSeconds]`
- **Leaderboard** — Position | Driver abbreviation | Total race time (MM:SS.mmm), updated with playback
- **Interpolation** — Positions and times interpolated between API snapshots for smooth playback
- **Accessibility** — Focus styles, keyboard (Space: play/pause; arrows: seek)
- **Responsive** — Tailwind breakpoints; layout stacks on small screens

## Track SVG

The app expects the track SVG to contain a path (optionally `id="track-centreline"`). The first `<path>` is used as the centreline; `path.getPointAtLength(distance * totalLength)` places car markers. `distanceAlongTrack` from the API is 0–1 along this path.
