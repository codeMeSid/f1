# F1 Race Visualization — Frontend Product Spec

## Product context

Single-page app where users select year and race, then watch a simulated race on the real track with playback controls and a live-updating leaderboard. **Frontend** is a SPA: Vite + React 19 + Tailwind. It consumes the backend API for race list and race data, then handles playback, track view, car movement, and leaderboard.

**Success for frontend:** User selects year then **manually** selects a race → sees loader with **selected track** and car moving on it + "Loading race..." → sees track with cars at start, then cars move along the track as playback runs, with playback + seek bar and leaderboard (position, driver abv, total race time) all in sync. Timeout/errors show a clear message and retry.

---

## Frontend requirements

| ID | Requirement | Acceptance criteria |
|----|-------------|---------------------|
| F1 | Year + race selection | One page; user picks year then **manually** picks race (no auto-selection of race when year changes); only valid combinations; each race option shows **track image and race name** (custom dropdown; accessible); Tailwind styling. |
| F2 | Loader | Show **selected track** (that race’s circuit SVG) with one car/indicator **moving along that track**; centered "Loading race..." (or equivalent); fallback (e.g. generic loader or spinner) when track cannot be loaded or selection missing. |
| F3 | Track + cars at start | Correct track SVG loaded; all participants at start positions (from API data). |
| F4 | Playback + seek | Play/pause and seek bar; playback drives positions and leaderboard from API telemetry. |
| F5 | Leaderboard | Columns: **Position** \| **Driver abbreviation** \| **Current total race time**; updates with playback time. |
| F6 | Car movement on track | Cars rendered on track SVG and move along it during playback; position from API `distanceAlongTrack` (interpolated). |
| F7 | Race API timeout & retry | Request timeout (e.g. AbortController) for `GET /api/race`; user-facing "Request timed out" (or similar) with retry; loading state cleared on timeout. |

---

## API contract (what frontend consumes)

Backend base URL: `/api`. See [BACKEND_SPEC.md](./BACKEND_SPEC.md) for full API spec.

| Endpoint | Purpose |
|----------|---------|
| `GET /api/races` | Years and races in one response (`years`, `racesByYear`) → populate year and race selectors. |
| `GET /api/race?year={year}&round={round}` | Full race payload → drive track view, playback, leaderboard, car positions. Backend may serve from persisted JSON cache after first load for fast response; response shape is unchanged. |

**Race payload (frontend usage)**

- **trackSvgPath** — Load this SVG for the track (and optionally loader).
- **durationSeconds** — Seek bar max; playback range [0, durationSeconds].
- **drivers** — List with driverId, abbreviation, color; use for leaderboard and car markers.
- **positionHistory** — Array of `{ time, positions[] }`. Each position: driverId, position, totalRaceTimeMs, **distanceAlongTrack** (0–1). Interpolate between snapshots for current time to get per-driver position, total race time, and distance along track for rendering and leaderboard.

**Errors:** Handle 400/404; show user-friendly message and optional retry. Handle **timeout** (e.g. 504 or client-side abort): show "Request timed out" (or equivalent) and retry; do not leave user in indefinite loading.

---

## Data model (frontend / playback)

- **State:** `currentTimeSeconds` in [0, durationSeconds].
- **At each render:** From positionHistory, find snapshots with time ≤ currentTimeSeconds and time ≥ currentTimeSeconds; interpolate:
  - **Position** — from snapshot (or rounded interpolated index).
  - **Total race time** — linear interpolation of totalRaceTimeMs → used for leaderboard sort and display.
  - **Distance along track** — linear interpolation of distanceAlongTrack → used to place each car on the track path.
- **Leaderboard:** Sort drivers by interpolated total race time ascending → order = position. Display: Position | Abbreviation | Formatted total race time (e.g. MM:SS.mmm).
- **Car movement:** For each driver, interpolated distanceAlongTrack → get point on track centreline: `path.getPointAtLength(distanceAlongTrack * totalPathLength)` → render car marker at (x, y). Update every frame (playback tick and on seek).

### Track SVG (frontend)

- Load SVG from **trackSvgPath** (from API).
- **Centreline path:** SVG must expose a single path (e.g. `<path id="track-centreline">`) representing the track centreline in start-to-finish order: distance 0 = start, 1 = one full lap. Use `path.getPointAtLength(distance * totalPathLength)` to get (x, y) for each car. If backend uses 0–1 per lap for multi-lap races, frontend may need to take modulo or scale; confirm with backend convention in [BACKEND_SPEC.md](./BACKEND_SPEC.md).

---

## Frontend task list

1. **Scaffold:** Vite + React 19, Tailwind configured, single-page layout.
2. **API client:** Functions for `GET /api/races` (years + racesByYear) and `GET /api/race?year=&round=`; loading and error handling; **request timeout** (e.g. AbortController) and timeout/retry UX for race fetch.
3. **Year + race selection:** User picks year then **manually** selects race (no auto-select on year change); race options show **track image + race name** (custom dropdown/list, not native `<select>`); only valid combinations; Tailwind styling; accessible.
4. **Loader:** Show **selected track** (circuit SVG from `circuitId` / `trackSvgPath` for selected race) with car/indicator **moving along that track’s path**; centered "Loading race..." text; **fallback** when track unavailable or no selection; show while race data is loading.
5. **Track view:** Load track SVG from trackSvgPath; ensure centreline path is available (e.g. id="track-centreline"); render all drivers at start using distanceAlongTrack.
6. **Playback engine:** State for currentTimeSeconds; play/pause and tick (e.g. requestAnimationFrame or interval); seek bar; clamp to [0, durationSeconds].
7. **Interpolation:** From positionHistory, at currentTimeSeconds compute per-driver position, total race time, and distanceAlongTrack (interpolate between snapshots).
8. **Leaderboard:** Table/list: Position | Driver abbreviation | Current total race time (formatted); update on playback tick and seek.
9. **Car movement on track:** Per driver: interpolated distanceAlongTrack → getPointAtLength on centreline path → render car marker at (x, y) with driver color/abbreviation; update every frame.
10. **Accessibility:** Focus management, keyboard for play/pause/seek; Tailwind focus styles; race selector keyboard/focus and labels.
11. **Responsive:** Layout and typography for small screens (Tailwind breakpoints).

---

## Reference

- Backend API and data conventions: [BACKEND_SPEC.md](./BACKEND_SPEC.md).
- Shared overview: [PRODUCT_SPEC.md](./PRODUCT_SPEC.md).
- Spec aligned with [BUG_REPORTS](./BUG_REPORTS/) (race selector UX, loader selected track, race API timeout).
