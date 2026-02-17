# Bug Report: Race selector UX — auto-selection and dropdown content

## Issue 1: Race auto-selected when year changes (Bug)

- **Title:** Race is auto-selected when user selects year; user should manually select the race.

- **Summary:** When the user selects a year in the Year dropdown, the Race dropdown is automatically set to the first race of that year. Expected behavior: only the year should change; the Race dropdown should show the placeholder (e.g. “Select race”) until the user explicitly chooses a race.

- **Steps to reproduce:**
  1. Open the F1 Race Visualization app.
  2. Ensure no year is selected (or select any year and note the current race).
  3. Select a year from the Year dropdown (e.g. 2024).
  4. Observe the Race dropdown.

- **Actual result:** The Race dropdown immediately shows the first race of the selected year (e.g. “1. Bahrain Grand Prix”) and race data may start loading without user choosing a race.

- **Expected result:** After selecting a year, the Race dropdown should show “Select race” (or equivalent placeholder). Race selection and loading should occur only after the user explicitly selects a race from the Race dropdown.

- **Environment:** OS/browser/runtime as used (e.g. macOS, Chrome, Node/Vite dev server). Frontend: Vite + React 19; component: `frontend/src/components/RaceSelector.jsx`.

- **Severity / Priority:** **Medium.** Wrong UX and potential confusion; user may not realize a race was auto-selected. Not data-corrupting.

- **Root cause (for implementer):** In `RaceSelector.jsx`, `handleYearChange` calls `onRoundChange(firstRound)` when the year changes (lines 23–29). When year changes, round should be cleared (e.g. `onRoundChange(null)`) instead of set to the first round. The `currentRound` memo (lines 18–22) also falls back to `roundOptions[0]?.value` when the selected round is invalid; after a year change with round cleared, the placeholder “Select race” should be shown (value `''`), not the first option.

- **Acceptance criteria:**  
  - Selecting a year never sets the race; Race dropdown shows placeholder until user selects a race.  
  - Loading race data and track view only starts when both year and round are selected by the user.

---

## Issue 2: Race dropdown options should include track image and race name (Enhancement)

- **Title:** Race dropdown options should show track image and race name.

- **Summary:** The Race dropdown currently shows only text (e.g. “1. Bahrain Grand Prix”). Each option should include the track image (e.g. track SVG or thumbnail) and the race name for better recognition and UX.

- **Steps to reproduce:**
  1. Open the app and select a year.
  2. Open the Race dropdown.
  3. Observe the list of options.

- **Actual result:** Options are plain text only: round number and race name (e.g. “1. Bahrain Grand Prix”). No track image.

- **Expected result:** Each option in the Race dropdown displays the track image (e.g. small track outline/thumbnail) and the race name. Layout should remain usable and accessible.

- **Environment:** Same as above. Backend already provides `circuitId` per race in `GET /api/races`; track SVGs are available at `/tracks/{circuitId}.svg` (see BACKEND_SPEC.md and race payload `trackSvgPath`).

- **Severity / Priority:** **Low / Medium.** Enhancement; improves usability and visual clarity. Native `<select>`/`<option>` cannot render images; implementation will require a custom dropdown (or list) that can show image + text per option.

- **Additional context:**  
  - `racesByYear` entries include `circuitId`; frontend can derive track image URL as `/tracks/{circuitId}.svg` for the race list.  
  - Ensure custom dropdown remains accessible (keyboard, focus, aria attributes) and works on small screens.

- **Acceptance criteria:**  
  - Each race option in the selector shows the track image (or thumbnail) and the race name.  
  - Dropdown/list remains accessible and usable (keyboard, focus, labels).

---

## Next steps

1. **Issue 1:** Change `handleYearChange` to call `onRoundChange(null)` (or equivalent) when year changes; ensure Race dropdown shows placeholder and no race loads until user selects a race. Adjust `currentRound` so it does not default to first round when `selectedRound` is null after a year change. Update any tests that assume round is auto-set on year change (e.g. `RaceSelector.test.jsx`).
2. **Issue 2:** Implement a custom race selector control (e.g. combobox or listbox) that renders track image + race name per option; keep or add accessibility attributes and keyboard support. Use `circuitId` from API to load `/tracks/{circuitId}.svg` for thumbnails.
3. Confirm behavior on main branch and in target browsers; add or adjust regression tests for “year change clears race” and, if desired, for dropdown content.
