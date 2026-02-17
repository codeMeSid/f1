# F1 Race Visualization — Backend

Python backend for the F1 race visualization app. Exposes race list and race telemetry for the SPA.

**Spec:** [../docs/BACKEND_SPEC.md](../docs/BACKEND_SPEC.md)

## Setup

- Python 3.10+
- Create a virtualenv and install deps:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # or .venv\Scripts\activate on Windows
pip install -r requirements.txt
```

## Run

**Development (with auto-reload on file changes):**
```bash
uvicorn app.main:app --reload --port 8000 --reload-exclude '__pycache__' --reload-exclude '*.pyc'
```

**Testing the race API (no reload):**  
The first `GET /api/race` request can take 60–90 seconds. If you run with `--reload`, a file change (e.g. your editor saving a file) will trigger a reload and the request will be dropped before the response is sent. To avoid that, run **without** `--reload` when calling the race endpoint:

```bash
uvicorn app.main:app --port 8000
```

- API: http://localhost:8000
- OpenAPI: http://localhost:8000/docs

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/races | Years (desc) and racesByYear in one response |
| GET | /api/race?year=&round= | Full race data (metadata, drivers, positionHistory) |
| GET | /health | Health check |

**Note:** The first request to `GET /api/race` for a given year/round loads data from FastF1 (network + processing). It can take **2–3 minutes**; the server will respond with 200 when ready or 504 if it times out (default timeout 180s). Subsequent requests for the same race are served from the file cache (and optionally from memory). To use a longer timeout, set `RACE_LOAD_TIMEOUT_SECONDS` (e.g. `RACE_LOAD_TIMEOUT_SECONDS=300`). To change where race JSON files are stored, set `RACE_CACHE_DIR` (default: `./data/race_cache`). Watch the terminal for "Loading race data…" and "Race data loaded successfully" logs.

## Data

- **distanceAlongTrack:** 0 = race start, 1 = race end (normalized over total laps). Frontend uses this with the track SVG centreline path for car placement.
- **positionHistory:** Sampled every 1 s. Each snapshot has every driver with position (1–N), totalRaceTimeMs, and distanceAlongTrack.
- **circuitId:** Maps to track SVG filename (e.g. `bahrain` → `/tracks/bahrain.svg`). Mapping is in `app/config.py`.

## Tests

```bash
pip install -r requirements.txt   # includes pytest, pytest-cov
pytest
# or with coverage:
pytest --cov=app --cov-report=term-missing
```

- **Unit:** `tests/test_config.py` (circuit ID mapping), `tests/test_schemas.py` (Pydantic validation).
- **API:** `tests/test_api.py` (GET /health, GET /api/races, GET /api/race; status codes, response shape, 404/422). FastF1 is mocked so no network required.

## Caching

- **Schedule:** Cached in memory per year to reduce FastF1 API calls.
- **Race telemetry (B6):** On first request for a given (year, round), the backend fetches from FastF1, transforms to the API payload, sends the response, and **persists the payload to a JSON file** under a configurable cache directory. On **subsequent** requests for that race, if a cache file exists, the backend **reads from the file and serves** for a fast response; otherwise it fetches, transforms, persists, and responds.
  - **Cache directory:** Set `RACE_CACHE_DIR` (default: `./data/race_cache`, relative to process cwd). The directory is created automatically on first write.
  - **File naming:** One file per race: `{year}_{round}.json` (e.g. `2024_1.json`). File contents match the `GET /api/race` 200 response body exactly.
  - **In-memory:** Successful responses are also kept in memory (bounded size) so repeat requests within the same process can be served without reading the file again.
