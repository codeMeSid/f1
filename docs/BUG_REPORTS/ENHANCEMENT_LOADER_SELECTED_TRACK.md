# Enhancement: Loader — show selected track with race moving on it

- **Title:** Loader should show the selected track and have the race (car) moving on that track, instead of a generic F1 car/track and racer.

- **Summary:** Currently the loader uses a generic F1-themed shape (or rounded square) with a generic car/racer moving around. The requested behavior is: during loading, display the **selected track** (the actual circuit for the race the user chose) and show the **race** (e.g. a car or indicator) **moving on that track**. This gives context (which track is loading) and reinforces that the user is about to see that specific race on that track.

- **Steps to reproduce (current behavior):**
  1. Open the F1 Race Visualization app.
  2. Select a year and a race so that race data starts loading.
  3. Observe the loader: it shows a generic track shape and a moving element, not the selected circuit.

- **Actual result:** Loader shows a generic track outline (or rounded square) and a generic car/racer moving (e.g. in a diamond or along a fixed path). The loader does not reflect which track or race was selected.

- **Expected result:**
  - **Track:** Show the **selected track** — i.e. the track SVG for the race the user selected (e.g. Bahrain, Monaco, etc.). Track can be resolved from the current selection: when `selectedYear` and `selectedRound` are set, the race entry in `racesByYear` has `circuitId`; track path is `/tracks/{circuitId}.svg` (same convention as full race payload `trackSvgPath`).
  - **Motion:** Show the **race** (e.g. one car or a clear “race” indicator) **moving on that track** — i.e. animating along the track’s centreline/path so it clearly appears to be driving on the selected circuit.
  - **Text:** Keep centered “Loading race…” (or equivalent) for clarity.

- **Environment:** Frontend: Vite + React 19, Tailwind. Loader: `frontend/src/components/Loader.jsx`. App shows loader when `hasRaceSelection && raceLoading`; at that time `selectedYear`, `selectedRound`, and `racesByYear` are available (from `useRaces()`), so the selected race’s `circuitId` and thus track path can be derived without waiting for full race data.

- **Severity / Priority:** **Enhancement.** Improves UX and clarity: user sees the actual track they selected and a car moving on it while the race loads. Suggests **Medium** priority if loader is being revised anyway (e.g. in response to BUG_REPORT_LOADER_TRACK_AND_CAR.md).

- **Implementation notes (for implementer):**
  - Pass into the Loader the information needed to show the selected track: e.g. `trackSvgPath` or `circuitId` (and optionally race name). App can derive from `racesByYear[selectedYear]` → find race with `round === selectedRound` → `circuitId` → `/tracks/{circuitId}.svg`.
  - Loader loads that track SVG (same approach as TrackView: fetch SVG, inject/use centreline path). Ensure loader handles loading/failure of the track SVG (e.g. fallback to current generic loader or a simple spinner).
  - Animate one car (or race indicator) along the track path using the same centreline logic as TrackView: `path.getPointAtLength(progress * totalLength)` or equivalent (e.g. requestAnimationFrame + progress 0→1 loop). No diamond or fixed keyframes; motion must follow the selected track path.
  - If no selection or track cannot be resolved, fall back to a simple generic loader (or existing one) so the app never blocks on missing track asset.

- **Relationship to existing docs:**
  - **FRONTEND_SPEC F2** currently says: “F1 car outline as track; one car animates along it; centered ‘Loading race…’.” This enhancement refines that to: **selected track** as the shape, **race moving on that track**.
  - **BUG_REPORT_LOADER_TRACK_AND_CAR.md** describes the bug (rounded square, diamond motion). Implementing this enhancement addresses the spirit of that report by using the real track and real path-based motion; consider closing or updating that report when this is done.

- **Acceptance criteria:**
  - When the user has selected a year and race and race data is loading, the loader displays the **selected track** (that race’s circuit SVG).
  - A car or race indicator **moves along that track’s path** (on the track), not in a generic diamond or unrelated path.
  - “Loading race…” (or equivalent) remains visible and centered.
  - If the selected track cannot be loaded or selection is missing, a safe fallback is shown (e.g. generic loader or spinner) and the app does not hang.

---

## Next steps

1. Update Loader to accept props such as `trackSvgPath` or `circuitId` (and optionally race name); App derives these from `selectedYear`, `selectedRound`, and `racesByYear` and passes them when showing the loader.
2. In Loader, fetch and render the selected track SVG; identify centreline path (same as TrackView).
3. Animate one car/indicator along that path (e.g. JS-driven position via `path.getPointAtLength()`).
4. Add fallback when track is unavailable or no selection; update tests and FRONTEND_SPEC F2 if the product spec is updated to “selected track + race on it.”
