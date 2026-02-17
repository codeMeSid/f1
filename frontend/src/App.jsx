import { useState } from "react";
import { RaceSelector } from "./components/RaceSelector";
import { Loader } from "./components/Loader";
import { Watermark } from "./components/Watermark";
import { TrackView } from "./components/TrackView";
import { Leaderboard } from "./components/Leaderboard";
import { PlaybackControls } from "./components/PlaybackControls";
import { useRaces } from "./hooks/useRaces";
import { useRaceData } from "./hooks/useRaceData";
import { usePlayback } from "./hooks/usePlayback";

function App() {
  const [selectedYear, setSelectedYear] = useState(null);
  const [selectedRound, setSelectedRound] = useState(null);

  const {
    years,
    racesByYear,
    loading: racesLoading,
    error: racesError,
  } = useRaces();
  const {
    raceData,
    loading: raceLoading,
    error: raceError,
    retry: retryRace,
  } = useRaceData(selectedYear, selectedRound);

  const {
    currentTimeSeconds,
    durationSeconds,
    isPlaying,
    toggle,
    seek,
    interpolated,
  } = usePlayback(raceData?.durationSeconds, raceData?.positionHistory);

  const hasRaceSelection = selectedYear != null && selectedRound != null;
  const selectedRace = hasRaceSelection
    ? ((racesByYear[String(selectedYear)] ?? []).find(
        (r) => r.round === selectedRound,
      ) ?? null)
    : null;
  const loaderTrackSvgPath = selectedRace
    ? `/tracks/${selectedRace.circuitId}.svg`
    : null;
  const showLoader = hasRaceSelection && raceLoading;
  const showRace = hasRaceSelection && raceData && !raceLoading;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-slate-800 px-4 py-3">
        <h1 className="text-xl font-bold text-slate-100 font-sans tracking-wide">
          F1 Race Visualization
        </h1>
      </header>

      <main className="flex-1 p-4 md:p-6 flex flex-col gap-6 max-w-6xl mx-auto w-full">
        <RaceSelector
          years={years}
          racesByYear={racesByYear}
          selectedYear={selectedYear}
          selectedRound={selectedRound}
          onYearChange={setSelectedYear}
          onRoundChange={setSelectedRound}
          loading={racesLoading}
          error={racesError}
        />

        {raceError && (
          <div className="rounded-lg bg-red-900/30 border border-red-500/50 p-4 text-red-200 flex flex-wrap items-center gap-3">
            <p>{raceError}</p>
            <button
              type="button"
              onClick={retryRace}
              className="focus-ring px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-500 text-white text-sm"
            >
              Retry
            </button>
          </div>
        )}

        {showLoader && <Loader trackSvgPath={loaderTrackSvgPath} />}

        {showRace && (
          <>
            <div className="text-slate-400 text-sm">
              {raceData.name} ({raceData.year}, Round {raceData.round})
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <TrackView
                  trackSvgPath={raceData.trackSvgPath}
                  drivers={raceData.drivers}
                  interpolated={interpolated}
                />
              </div>
              <div className="flex flex-col gap-4">
                <PlaybackControls
                  currentTimeSeconds={currentTimeSeconds}
                  durationSeconds={durationSeconds}
                  isPlaying={isPlaying}
                  onToggle={toggle}
                  onSeek={seek}
                />
                <Leaderboard
                  drivers={raceData.drivers}
                  interpolated={interpolated}
                />
              </div>
            </div>
          </>
        )}

        {!hasRaceSelection && !racesLoading && !racesError && (
          <div className="flex-1 flex flex-col min-h-0">
            <p className="text-slate-500 text-center py-4">
              Select a year and race to start.
            </p>
            <Watermark />
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
