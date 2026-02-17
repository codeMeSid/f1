# F1 Race Visualization — Backend Product Spec

## Product context

Single-page app where users select year and race, then watch a simulated race on the real track with playback and leaderboard. **Backend** exposes race list and race data (metadata + telemetry/positions + track position per driver per time) via a Python service using FastF1. Track SVGs are supplied per circuit (e.g. from a track folder).

**Success for backend:** Frontend can call `/api/races` (years + races in one response) and `/api/race?year=&round=` and receive consistent, complete data including `distanceAlongTrack` so cars can move on the track. If race data cannot be returned in a reasonable time, backend returns a clear timeout/error (e.g. 504/503) so the client can show a message and retry.

---

## Backend requirements

| ID | Requirement | Acceptance criteria |
|----|-------------|---------------------|
| B1 | Race list API | `GET /api/races` returns years and all races by year in a single response; circuitId maps to track SVG. |
| B2 | Race data API | `GET /api/race?year=&round=` returns metadata, drivers, and positionHistory with position, totalRaceTimeMs, distanceAlongTrack per driver per snapshot. |
| B3 | Track position | positionHistory includes distanceAlongTrack (0–1) so frontend can place cars on track centreline. |
| B4 | Data quality | Positions 1–N at every time step; time-ordered snapshots; document distanceAlongTrack convention (0–1 per lap vs whole race). |
| B5 | Race API timeout & robustness | Race data load (e.g. FastF1) is bounded by a timeout; on timeout or external API failure return 504 (or 503) with clear `detail`. Prefer caching successful race responses to avoid repeated slow calls. |
| B6 | Race telemetry persistence | On **first** request for a given (year, round): fetch telemetry from FastF1, transform to the frontend payload format, send the response, and **persist the payload to a JSON file** (e.g. under a configurable cache directory, keyed by `year_round`). On **subsequent** requests for that race: if a cache file exists, **read from the file and serve** for fast response; otherwise fetch, transform, persist, and respond. Optionally keep in-memory cache in addition. |

---

## API spec

Base URL: `/api` (or as deployed). All responses JSON. Errors: `4xx`/`5xx` with body `{ "detail": "..." }`. CORS enabled for SPA origin.

### 1. List years and races

**Request:** `GET /api/races`

No query parameters. Returns all available years and their races in one response.

**Response** `200`

```json
{
  "years": [2024, 2023, 2022],
  "racesByYear": {
    "2024": [
      {
        "round": 1,
        "name": "Bahrain Grand Prix",
        "circuitId": "bahrain",
        "country": "Bahrain",
        "raceDate": "2024-03-02"
      },
      {
        "round": 2,
        "name": "Saudi Arabian Grand Prix",
        "circuitId": "jeddah",
        "country": "Saudi Arabia",
        "raceDate": "2024-03-09"
      }
    ],
    "2023": [
      {
        "round": 1,
        "name": "Bahrain Grand Prix",
        "circuitId": "bahrain",
        "country": "Bahrain",
        "raceDate": "2023-03-05"
      }
    ]
  }
}
```

- **years:** Sorted descending (most recent first). Only years with at least one race that has usable telemetry.
- **racesByYear:** Object keyed by year (string). Each value is an array of races for that year, ordered by `round` ascending.
- **circuitId:** Stable id used by frontend to load track SVG (e.g. filename without extension). Must match track folder convention.

---

### 2. Get race data (metadata + telemetry for playback)

**Request:** `GET /api/race?year=2024&round=1`

| Query | Type   | Required | Description      |
|-------|--------|----------|------------------|
| year  | number | yes      | Season year.     |
| round | number | yes      | Race round (1–24). |

**Response** `200`

```json
{
  "year": 2024,
  "round": 1,
  "name": "Bahrain Grand Prix",
  "circuitId": "bahrain",
  "trackSvgPath": "/tracks/bahrain.svg",
  "sessionStartTime": "2024-03-02T15:00:00Z",
  "durationSeconds": 7200,
  "drivers": [
    {
      "driverId": "verstappen",
      "abbreviation": "VER",
      "number": "1",
      "teamName": "Red Bull Racing",
      "color": "#0600EF"
    }
  ],
  "positionHistory": [
    {
      "time": 0,
      "positions": [
        { "driverId": "verstappen", "position": 1, "totalRaceTimeMs": 0, "distanceAlongTrack": 0 },
        { "driverId": "perez", "position": 2, "totalRaceTimeMs": 0, "distanceAlongTrack": 0 }
      ]
    },
    {
      "time": 1000,
      "positions": [
        { "driverId": "verstappen", "position": 1, "totalRaceTimeMs": 101200, "distanceAlongTrack": 0.12 },
        { "driverId": "perez", "position": 2, "totalRaceTimeMs": 101500, "distanceAlongTrack": 0.118 }
      ]
    }
  ]
}
```

**Field semantics (backend responsibility)**

- **trackSvgPath:** Path or URL for the track SVG for this circuitId. Frontend uses it to load the SVG and (if desired) for the loader.
- **durationSeconds:** Race duration in seconds (seek bar max).
- **positionHistory:** Time-ordered snapshots. `time` = seconds since race start (0 = start). Each snapshot must include every driver with: `position` (1-based), `totalRaceTimeMs`, and `distanceAlongTrack` (0–1 along track centreline; document convention: per lap or whole race).
- **drivers:** Stable list for the race; `abbreviation` and `color` used by frontend for leaderboard and car markers.

**Errors**

- `404` — race not found or no telemetry.
- `400` — missing/invalid `year` or `round`.
- `504` or `503` — backend timeout or external (e.g. F1) API failure; `detail` should indicate timeout or temporary failure so frontend can show "Request timed out" (or similar) and retry.

---

## Data model (backend)

- **Source:** FastF1 session (race session): laps, car data, position data, and distance (or X/Y) from telemetry.
- **Derived series:** For each driver: (time_s, position, total_race_time_ms, distance_along_track). Time = seconds since session start; total_race_time_ms = cumulative race time; **distance_along_track** = normalized 0–1 along the track (e.g. from FastF1 lap distance; or from X/Y projected onto track centreline if available). Document in repo whether 0–1 is **per lap** or **whole race** so frontend can use the same convention.
- **Sampling:** Produce snapshots at fixed interval (e.g. 1 s). Each snapshot = list of (driverId, position, totalRaceTimeMs, distanceAlongTrack). Positions must be 1–N with no gaps at every time step; distanceAlongTrack in [0, 1].
- **Output:** Single array `positionHistory` with strictly ascending `time`. Frontend will interpolate between snapshots for smooth playback and car movement.

### Race telemetry persistence (file cache)

- **Flow:** When `GET /api/race?year=&round=` is called:
  1. **Cache lookup:** If a persisted JSON file exists for this (year, round), read it and return the payload (fast path).
  2. **Miss:** Otherwise, fetch from FastF1, transform to the API payload format (metadata, drivers, positionHistory), return the response to the client, and **write the same payload to a JSON file** in the cache directory (e.g. `{cache_dir}/{year}_{round}.json`).
- **Cache directory:** Configurable (e.g. env `RACE_CACHE_DIR` or default `./data/race_cache`); ensure directory exists or is created on first write. Document in backend README.
- **File format:** Single JSON file per race; contents match the `GET /api/race` 200 response body exactly so the file can be served as-is (or parsed and validated before response).
- **Optional:** In-memory cache can still be used so that within the same process, repeated requests for the same race are served from memory after the first load (from file or from FastF1).

### Track SVG convention (backend part)

- One track SVG per circuit; **circuitId** maps to filename (e.g. `bahrain` → `bahrain.svg`).
- Backend’s **distanceAlongTrack** is normalized along the **same** centreline the frontend uses (see [FRONTEND_SPEC.md](./FRONTEND_SPEC.md) for centreline path). Agree with frontend: 0–1 per lap vs 0–1 for whole race.

---

## Backend task list

1. **Project setup:** Python env, FastF1, FastAPI (or Flask), CORS for SPA origin.
2. **FastF1 integration:** Load session by year + round (race); get drivers, laps, timing/position data; handle missing or incomplete data (404 or partial response).
3. **Circuit id mapping:** Map FastF1 circuit to stable `circuitId` and to `trackSvgPath` (config or table).
4. **Build position history:** From laps/timing (and distance or X/Y telemetry), produce (time_s, driver_id, position, total_race_time_ms, distance_along_track) at fixed interval (e.g. 1 s). Ensure positions 1–N and distance_along_track in [0, 1]. Document distanceAlongTrack convention.
5. **Endpoint GET /api/races:** Return years (sorted descending) and racesByYear (years keyed to array of races with round, name, circuitId, country, date) in a single response.
6. **Endpoint GET /api/race:** Query by year + round; return full payload (metadata + drivers + positionHistory); set trackSvgPath from circuitId. Enforce a **timeout** around FastF1 load; on timeout or external failure return 504/503 with clear `detail`.
7. **Race telemetry persistence (file cache):** On first request for a (year, round): fetch from FastF1, transform to API payload, send response, and **save payload to a JSON file** (e.g. `{RACE_CACHE_DIR}/{year}_{round}.json`). On subsequent requests: if file exists, **read from file and serve** for fast response; otherwise fetch, transform, persist, and respond. Configurable cache directory (env or default). Optional in-memory cache in addition.
8. **Docs:** Optional OpenAPI at `/docs`; document 504/503 for race endpoint.

---

## Reference

- Frontend contract: [FRONTEND_SPEC.md](./FRONTEND_SPEC.md) (API contract summary and track centreline usage).
- Shared overview: [PRODUCT_SPEC.md](./PRODUCT_SPEC.md).
- Spec aligned with [BUG_REPORTS](./BUG_REPORTS/) (race API timeout; frontend handles timeout/retry).
