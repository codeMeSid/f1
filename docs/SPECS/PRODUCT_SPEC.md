# F1 Race Visualization App — Product Overview

Single source for product scope and requirements. **Implementation specs** are split by discipline:

- **Backend:** [BACKEND_SPEC.md](./BACKEND_SPEC.md) — API, data model, task list (Python / FastF1).
- **Frontend:** [FRONTEND_SPEC.md](./FRONTEND_SPEC.md) — UI requirements, API contract, playback model, task list (Vite + React 19 + Tailwind).

---

## Scope

- **Styling:** Tailwind CSS for the SPA.
- **Year + race selection:** User picks year then **manually** selects a race (no auto-selection of race when year changes). Race selector shows each option with **track image and race name** (custom dropdown; accessible).
- **Leaderboard:** Position | Driver abbreviation | Current total race time (at playback time).
- **Loader:** Show the **selected track** (that race’s circuit) with one car/indicator **moving along that track**; centered "Loading race..." text; fallback when track cannot be loaded.
- **Car movement on track:** Cars are visualised on the track and move along it during playback (telemetry-driven).
- **API robustness:** Race data request may be slow; backend and/or frontend enforce timeouts and surface clear timeout/error with retry so users are not left hanging.
- **Race telemetry persistence:** When a particular race is requested, its telemetry is fetched (FastF1), transformed to the frontend-ready format, and sent. The **first time** that race is requested, the response is also **saved to a JSON file**; **from the next time onwards** the backend reads from that file and serves it for fast response (same response shape; no frontend change).

---

## Product brief

**Goal:** Single-page app where users select year and race, then watch a simulated race on the real track with playback controls and a live-updating leaderboard, powered by FastF1 telemetry.

**Tech:** SPA = Vite + React 19 + Tailwind. Backend = Python (FastF1). Tracks = folder of SVGs (one per track).

**Success:** User selects year, then manually selects a race → sees loader with **selected track** and car moving on it → sees track with cars at start, then cars move along the track as playback runs, with playback + seek bar and leaderboard (position, driver abv, total race time) all in sync. If the race API is slow or times out, user sees a clear message and can retry.

---

## Requirements (overview)

| ID | Requirement | Owner | Acceptance criteria |
|----|-------------|--------|---------------------|
| R1 | Year + race selection | Frontend | One page; valid year/race only; **no auto-select race on year change**; race options show **track image + race name** (custom dropdown); Tailwind. |
| R2 | Loader | Frontend | **Selected track** (circuit SVG) with car/indicator **moving on that track**; "Loading race..." in center; fallback when track unavailable. |
| R3 | Track + cars at start | Frontend | Correct track SVG; all participants at start. |
| R4 | Playback + seek | Frontend | Play/pause and seek bar; drives positions and leaderboard. |
| R5 | Leaderboard | Frontend | Position \| Driver abv \| Current total race time; updates with playback. |
| R6 | Car movement on track | Frontend | Cars on track SVG move during playback (telemetry-driven). |
| R7 | Backend API & data | Backend | Race list + race data with metadata, drivers, positionHistory (incl. distanceAlongTrack). |
| R8 | Race API timeout & errors | Backend + Frontend | Backend: respond in reasonable time or return 504/503 with clear detail; consider timeout and caching. Frontend: request timeout and user-facing "Request timed out" with retry. |
| R9 | Race telemetry persistence | Backend | First request for a race: fetch telemetry, transform to frontend format, send response, and save to JSON file. Subsequent requests: serve from JSON file for fast response. |

Details, API spec, data model, and task lists are in [BACKEND_SPEC.md](./BACKEND_SPEC.md) and [FRONTEND_SPEC.md](./FRONTEND_SPEC.md).

---

## Spec updates from bug reports

The requirements above were updated to reflect [BUG_REPORTS](./BUG_REPORTS/): race selector UX (no auto-select, track image + race name in options), loader (selected track + car on it), and race API timeout handling. See individual reports for reproduction steps and implementation notes.

---

## Shared conventions

- **circuitId** ↔ track SVG path: agreed between backend and frontend (e.g. circuitId = filename without extension).
- **distanceAlongTrack:** 0–1 along track centreline; backend and frontend must use the same convention (per lap vs whole race) — documented in [BACKEND_SPEC.md](./BACKEND_SPEC.md).
- **Position history sampling:** e.g. 1 s interval; frontend interpolates between snapshots for smooth playback and car movement.
