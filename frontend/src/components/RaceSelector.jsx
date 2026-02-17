import { useMemo, useState, useRef, useEffect } from 'react';

const TRACK_BASE = '/tracks';

/**
 * Year and race selectors; only valid combinations.
 * Year: native select. Race: custom dropdown with track image + race name (accessible).
 * No auto-selection of race when year changes (user must manually pick race).
 * Tailwind styled; accessible labels, focus, and keyboard.
 */
export function RaceSelector({ years, racesByYear, selectedYear, selectedRound, onYearChange, onRoundChange, loading, error }) {
  const races = useMemo(
    () => (selectedYear != null ? racesByYear[String(selectedYear)] ?? [] : []),
    [selectedYear, racesByYear]
  );

  // When year changes we do not set round; selectedRound stays null until user picks.
  // Only normalize when selectedRound is set but invalid for current year (e.g. stale).
  const currentRound = useMemo(() => {
    if (selectedRound == null) return null;
    const valid = races.some((r) => r.round === selectedRound);
    return valid ? selectedRound : null;
  }, [races, selectedRound]);

  const [raceDropdownOpen, setRaceDropdownOpen] = useState(false);
  const raceDropdownRef = useRef(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const selectedRace = useMemo(
    () => races.find((r) => r.round === currentRound) ?? null,
    [races, currentRound]
  );

  const handleYearChange = (e) => {
    const y = e.target.value ? Number(e.target.value) : null;
    onYearChange(y);
    onRoundChange(null);
  };

  const handleRaceSelect = (race) => {
    onRoundChange(race.round);
    setRaceDropdownOpen(false);
    setHighlightedIndex(-1);
  };

  const handleRaceKeyDown = (e) => {
    if (!raceDropdownOpen) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        setRaceDropdownOpen(true);
        setHighlightedIndex(0);
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setRaceDropdownOpen(false);
      setHighlightedIndex(-1);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((i) => (i < races.length - 1 ? i + 1 : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((i) => (i > 0 ? i - 1 : races.length - 1));
      return;
    }
    if (e.key === 'Enter' && highlightedIndex >= 0 && races[highlightedIndex]) {
      e.preventDefault();
      handleRaceSelect(races[highlightedIndex]);
      return;
    }
  };

  useEffect(() => {
    if (!raceDropdownOpen) return;
    const el = raceDropdownRef.current?.querySelector(`[data-option-index="${highlightedIndex}"]`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [raceDropdownOpen, highlightedIndex]);

  useEffect(() => {
    if (!raceDropdownOpen) return;
    function handleClickOutside(ev) {
      if (raceDropdownRef.current && !raceDropdownRef.current.contains(ev.target)) {
        setRaceDropdownOpen(false);
        setHighlightedIndex(-1);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [raceDropdownOpen]);

  if (loading) {
    return (
      <div className="flex flex-wrap items-center gap-4 p-4 rounded-lg bg-slate-800/50">
        <span className="text-slate-400">Loading races…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg bg-red-900/30 border border-red-500/50 p-4 text-red-200">
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-4 p-4 rounded-lg bg-slate-800/50">
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-300">
        Year
        <select
          value={selectedYear ?? ''}
          onChange={handleYearChange}
          className="focus-ring rounded-md border border-slate-600 bg-slate-800 px-3 py-2 text-slate-100 min-w-[120px]"
          aria-label="Select season year"
        >
          <option value="">Select year</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-col gap-1" ref={raceDropdownRef}>
        <label id="race-select-label" className="text-sm font-medium text-slate-300">
          Race
        </label>
        <div className="relative min-w-[260px]">
          <button
            type="button"
            disabled={!selectedYear || races.length === 0}
            onClick={() => setRaceDropdownOpen((open) => !open)}
            onKeyDown={handleRaceKeyDown}
            className="focus-ring w-full rounded-md border border-slate-600 bg-slate-800 px-3 py-2 text-left text-slate-100 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-3"
            aria-haspopup="listbox"
            aria-expanded={raceDropdownOpen}
            aria-labelledby="race-select-label"
            aria-activedescendant={raceDropdownOpen && highlightedIndex >= 0 ? `race-option-${highlightedIndex}` : undefined}
          >
            {selectedRace ? (
              <>
                <img
                  src={`${TRACK_BASE}/${selectedRace.circuitId}.svg`}
                  alt=""
                  className="w-10 h-8 object-contain flex-shrink-0 text-slate-600"
                  aria-hidden
                />
                <span className="truncate">
                  {selectedRace.round}. {selectedRace.name}
                </span>
              </>
            ) : (
              <span className="text-slate-500">Select race</span>
            )}
          </button>
          {raceDropdownOpen && races.length > 0 && (
            <ul
              role="listbox"
              aria-labelledby="race-select-label"
              className="absolute z-10 mt-1 w-full max-h-72 overflow-auto rounded-md border border-slate-600 bg-slate-800 py-1 shadow-lg"
            >
              {races.map((race, index) => (
                <li
                  key={race.round}
                  id={`race-option-${index}`}
                  data-option-index={index}
                  role="option"
                  aria-selected={currentRound === race.round}
                  className={`flex items-center gap-3 px-3 py-2 cursor-pointer text-slate-100 focus:outline-none ${
                    highlightedIndex === index ? 'bg-slate-600' : 'hover:bg-slate-700'
                  }`}
                  onClick={() => handleRaceSelect(race)}
                  onMouseEnter={() => setHighlightedIndex(index)}
                >
                  <img
                    src={`${TRACK_BASE}/${race.circuitId}.svg`}
                    alt=""
                    className="w-10 h-8 object-contain flex-shrink-0"
                    aria-hidden
                  />
                  <span className="truncate">
                    {race.round}. {race.name}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
