# Bug Report: Loader — rounded square shape and car moving in diamond pattern, not on track

- **Title:** Loader shows rounded square instead of F1 track outline; car moves in diamond pattern and is not on the track.

- **Summary:** The loading screen is supposed to show an F1-themed loader: an F1-style track outline with one car animating along it and centered "Loading race..." text (per FRONTEND_SPEC F2). In practice, the track is a rounded rectangle (rounded square), and the car is a dot moving in a diamond pattern via CSS keyframes—not following the track path. The car does not appear to be on the track.

- **Steps to reproduce:**
  1. Open the F1 Race Visualization app.
  2. Select a year and a race so that race data starts loading.
  3. Observe the loader shown while the race is loading.

- **Actual result:**
  - The track outline is a rounded rectangle (rounded square) shape, not an F1-style circuit/track outline.
  - The “car” (red dot) moves in a diamond pattern: it goes between four points (left-middle → top-middle → right-middle → bottom-middle) in a loop.
  - The car’s position is driven by CSS keyframes (`left`/`top` percentages), not by the SVG track path, so the car is not visually on the track and does not follow the track contour.

- **Expected result (per FRONTEND_SPEC F2):**
  - **Track:** F1 car outline as track — i.e. a track shape that reads as an F1-style circuit (e.g. oval/circuit outline), not a generic rounded square.
  - **Car:** One car animates **along** the track — the car should follow the track path so it appears to be driving on the track, not tracing an unrelated diamond.

- **Environment:** Frontend: Vite + React 19, Tailwind. Component: `frontend/src/components/Loader.jsx`. OS/browser as used.

- **Severity / Priority:** **Medium.** Loader is visible during every race load; incorrect shape and motion undermine the F1 theme and spec compliance. No functional breakage.

- **Root cause (for implementer):**
  - **Shape:** The SVG path in `Loader.jsx` (e.g. `d="M 20 60 Q 20 20 60 20 L 140 20 ..."`) draws a rounded rectangle. It should be replaced or redrawn to represent an F1-style circuit outline (e.g. simplified oval/circuit with straights and curves).
  - **Car motion:** The car is a `<span>` positioned with CSS keyframes (`loaderDrive`: fixed `left`/`top` percentages). That path is a diamond and is independent of the SVG path. To have the car “on the track,” the car position should be derived from the track path (e.g. use the same SVG path and animate `stroke-dashoffset` / motion path, or compute positions via `path.getPointAtLength(progress * path.getTotalLength())` and update the car position in JS or via a motion path animation so the car follows the track).

- **Additional context:** The "Loading race…" text is present and centered as specified. Only the track shape and car motion are wrong.

- **Acceptance criteria:**
  - Loader track outline reads as an F1-style circuit (not a generic rounded square).
  - One car (or car indicator) animates along that track path so it clearly appears to be on the track.
  - "Loading race..." (or equivalent) remains centered.

---

## Next steps

1. Redesign the loader SVG path to an F1-style circuit outline (simplified oval/circuit with recognisable track-like shape).
2. Animate the car along that path (e.g. SVG motion path, or JS that samples `path.getPointAtLength()` and positions the car element).
3. Remove or replace the diamond-pattern CSS keyframe animation so the car no longer moves in a diamond.
4. Manually verify the loader in the target browser(s); add or update tests if the component is under test.
