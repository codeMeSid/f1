# Bug Report: Race API request takes forever and always results in timeout

- **Title:** On selecting year and race, the API request takes a very long time and always results in timeout.

- **Summary:** After the user selects a year and a race, the frontend calls `GET /api/race?year=&round=`. The request takes an extremely long time and consistently ends in a timeout instead of returning race data. The user cannot load a race.

- **Steps to reproduce:**
  1. Open the F1 Race Visualization app.
  2. Select a year from the Year dropdown (e.g. 2024).
  3. Select a race from the Race dropdown (e.g. Bahrain Grand Prix).
  4. Observe the loader and wait for the request to complete.

- **Actual result:** The request to load race data runs for a very long time (e.g. many tens of seconds or minutes) and then fails with a timeout. The user sees the loading state until the timeout occurs, then likely an error (e.g. network/timeout message). Race data is never shown.

- **Expected result:** Either (a) the API responds within a reasonable time (e.g. several seconds to tens of seconds) with race data, or (b) if the backend cannot respond in time, the client or server should enforce a timeout and return a clear error (e.g. “Request timed out” or 504) so the user can retry or understand the failure.

- **Environment:** Frontend: Vite + React 19; `fetchRace()` in `frontend/src/api/client.js` uses `fetch()` with no timeout. Backend: FastAPI; `GET /api/race` calls `get_race_data(year, round)` in `backend/app/services/fastf1_service.py`, which uses FastF1’s `session.load(laps=True, telemetry=False)` to fetch session and lap data from external F1 data sources. OS/browser/network as used by the user.

- **Severity / Priority:** **High.** Users cannot load any race; the main flow is broken. Timeout may be perceived as “the app doesn’t work.”

- **Likely causes (for implementer):**
  - **Backend latency:** `get_race_data()` calls FastF1’s `session.load(laps=True, telemetry=False)`, which performs network requests to load schedule, session, and lap data. This can be slow (e.g. 30+ seconds or more) depending on F1 API response times and network. There is no server-side timeout or async/background handling, so the HTTP request is held open until FastF1 finishes or fails.
  - **Client/proxy timeout:** The frontend does not set a request timeout (no `AbortController` + `setTimeout` or fetch `signal`). Browsers, reverse proxies, or load balancers may close long-lived connections (e.g. 60–120 seconds), which the user would see as a timeout.
  - **No timeout handling:** Neither backend nor frontend explicitly handles “too slow” or “timeout” scenarios, so the request either hangs until something else times out or eventually fails without a clear timeout message.

- **Additional context:**
  - `GET /api/races` may be fast (cached schedule); the problematic call is `GET /api/race?year=&round=`.
  - Intermittent slowness could be due to F1 API rate limits or network conditions; “always” timeout suggests either a very slow backend path or a fixed timeout (e.g. proxy) that is shorter than the time the backend needs.

- **Acceptance criteria:**
  - Race data loads within an acceptable time for supported year/round, or the user receives a clear timeout/error message (e.g. “Request timed out – try again” or 504) with optional retry.
  - Backend and/or frontend implement explicit timeout behaviour (e.g. server-side timeout for FastF1 load, client-side request timeout with AbortController) and consistent error handling so timeouts are identifiable and not confused with other failures.

---

## Next steps

1. **Confirm:** Reproduce on target environment; note exact timeout duration and error message (browser dev tools Network tab, backend logs). Check for proxy/gateway timeouts (e.g. 504).
2. **Backend:** Consider (a) adding a timeout around FastF1 `session.load()` / `get_race_data()` so long-running work does not hold the request indefinitely; (b) returning 504 or 503 with a clear detail when timeout or external API failure occurs; (c) caching successful race responses to avoid repeated slow calls for the same year/round.
3. **Frontend:** Add a request timeout (e.g. AbortController + setTimeout) to `fetchRace()` and surface a user-friendly “Request timed out” (or similar) with retry; ensure loading state is cleared on timeout.
4. **Docs:** If timeouts or retries are part of the contract, document in BACKEND_SPEC or FRONTEND_SPEC.
