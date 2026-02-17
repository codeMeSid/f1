"""
FastF1 integration: schedule, race session, and position history.

distanceAlongTrack convention: 0 = race start, 1 = race end (normalized over total laps).
Sampling: 1 second intervals. Positions 1-N at every time step.

Race telemetry persistence (B6): On first request for (year, round), fetch from FastF1,
transform, respond, and persist payload to JSON under RACE_CACHE_DIR. On subsequent
requests, serve from file if present; otherwise fetch, transform, persist, respond.
Optional in-memory cache for same-process repeat requests.
"""
from __future__ import annotations

import json
import logging
import os
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
from typing import Any

import fastf1
import pandas as pd

from app.config import (
    RACE_CACHE_DIR,
    RACE_CACHE_MAX_ENTRIES,
    RACE_LOAD_TIMEOUT_SECONDS,
    get_circuit_id,
)

logger = logging.getLogger(__name__)


class RaceLoadTimeoutError(Exception):
    """Raised when loading race data exceeds the configured timeout (caller should return 504)."""


class RaceLoadUnavailableError(Exception):
    """Raised when external API or data is unavailable (caller should return 503)."""


# Cache for schedule per year (avoid repeated API calls)
_schedule_cache: dict[int, Any] = {}

# Cache for successful race payloads: (year, round) -> payload dict. Bounded by RACE_CACHE_MAX_ENTRIES.
_race_data_cache: dict[tuple[int, int], dict[str, Any]] = {}

# Single-thread executor for running get_race_data with a timeout (FastF1 is blocking)
_executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="race_load")

# Supported years for race list (FastF1 has good data from 2018)
SUPPORTED_YEARS = list(range(2024, 2017, -1))  # 2024 down to 2018


def _race_cache_file_path(year: int, round_num: int) -> str:
    """Path to persisted JSON file for (year, round). File name: {year}_{round}.json."""
    return os.path.join(RACE_CACHE_DIR, f"{year}_{round_num}.json")


def _read_race_from_file(path: str) -> dict[str, Any] | None:
    """Read race payload from JSON file. Returns None if file missing or invalid."""
    if not os.path.isfile(path):
        return None
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, json.JSONDecodeError) as e:
        logger.warning("Failed to read race cache file %s: %s", path, e)
        return None


def _write_race_to_file(path: str, payload: dict[str, Any]) -> None:
    """Write race payload to JSON file. Creates cache directory if needed."""
    dir_path = os.path.dirname(path)
    if dir_path:
        os.makedirs(dir_path, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)


def get_races_response() -> dict[str, Any]:
    """
    Build GET /api/races response: years (desc) and racesByYear.
    Only includes years that have at least one race with F1 API support.
    """
    years: list[int] = []
    races_by_year: dict[str, list[dict[str, Any]]] = {}

    for year in SUPPORTED_YEARS:
        try:
            schedule = _get_schedule(year)
            if schedule is None:
                continue
            # Filter to non-testing events that have a race
            event_races: list[dict[str, Any]] = []
            for _, row in schedule.iterrows():
                if str(row.get("EventFormat", "")).lower() == "testing":
                    continue
                round_num = int(row["RoundNumber"])
                if round_num == 0:
                    continue
                if not row.get("F1ApiSupport", True):
                    continue
                location = row.get("Location") or ""
                event_name = row.get("EventName") or row.get("OfficialEventName") or ""
                event_date = row.get("EventDate")
                if pd.isna(event_date):
                    date_str = ""
                else:
                    date_str = pd.Timestamp(event_date).strftime("%Y-%m-%d")
                circuit_id = get_circuit_id(str(location) if location else None, str(event_name) if event_name else None)
                event_races.append({
                    "round": round_num,
                    "name": str(row.get("EventName") or row.get("OfficialEventName") or "Race"),
                    "circuitId": circuit_id,
                    "country": str(row.get("Country") or ""),
                    "raceDate": date_str,
                })
            if event_races:
                event_races.sort(key=lambda x: x["round"])
                years.append(year)
                races_by_year[str(year)] = event_races
        except Exception as e:
            logger.warning("Failed to load schedule for year %s: %s", year, e)
            continue

    return {"years": years, "racesByYear": races_by_year}


def _get_schedule(year: int):
    if year in _schedule_cache:
        return _schedule_cache[year]
    try:
        schedule = fastf1.get_event_schedule(year)
        _schedule_cache[year] = schedule
        return schedule
    except Exception:
        return None


def get_race_data(year: int, round_num: int) -> dict[str, Any] | None:
    """
    Load race session for year/round and return full race payload for GET /api/race.
    Returns None if not found or no usable telemetry (caller returns 404).
    """
    try:
        schedule = fastf1.get_event_schedule(year)
        event = schedule.get_event_by_round(round_num)
        if event is None:
            return None
        session = event.get_race()
        if session is None:
            return None
        if not getattr(session, "f1_api_support", True):
            logger.warning("Race %s round %s has no F1 API support", year, round_num)
        session.load(laps=True, telemetry=False)
    except Exception as e:
        logger.exception("Failed to load session %s round %s: %s", year, round_num, e)
        return None

    # Metadata
    location = getattr(event, "Location", None) or ""
    event_name = getattr(event, "EventName", None) or getattr(event, "OfficialEventName", None) or ""
    circuit_id = get_circuit_id(str(location) if location else None, str(event_name) if event_name else None)
    track_svg_path = f"/tracks/{circuit_id}.svg"

    session_start = getattr(session, "session_start_time", None)
    if session_start is not None and hasattr(session_start, "total_seconds"):
        session_start_iso = pd.Timestamp("1970-01-01") + pd.Timedelta(seconds=session_start.total_seconds())
        session_start_str = session_start_iso.isoformat() + "Z"
    else:
        session_start_str = ""

    # Drivers from results or laps
    drivers_list: list[dict[str, Any]] = []
    driver_abbrev_to_id: dict[str, str] = {}
    try:
        results = session.results
        if results is not None and hasattr(results, "iterrows"):
            for _idx, row in results.iterrows():
                abbr = str(row.get("Abbreviation", row.get("DriverNumber", "")))
                if not abbr or abbr == "nan":
                    continue
                driver_id = abbr.lower()
                driver_abbrev_to_id[abbr] = driver_id
                team = str(row.get("TeamName", ""))
                num = str(row.get("DriverNumber", ""))
                color = str(row.get("TeamColor", "#808080"))
                if not color.startswith("#"):
                    color = "#808080"
                drivers_list.append({
                    "driverId": driver_id,
                    "abbreviation": abbr,
                    "number": num,
                    "teamName": team,
                    "color": color,
                })
    except Exception as e:
        logger.warning("Could not get results: %s", e)
    if not drivers_list and hasattr(session, "laps") and session.laps is not None:
        # Fallback: unique drivers from laps (Driver = 3-letter abbrev)
        laps_df = session.laps
        col = "Driver" if "Driver" in laps_df.columns else "DriverNumber"
        for abbr in laps_df[col].dropna().astype(str).unique():
            abbr = abbr.strip()
            if not abbr or abbr == "nan":
                continue
            driver_id = abbr.lower()
            if driver_id not in driver_abbrev_to_id:
                driver_abbrev_to_id[abbr] = driver_id
                drivers_list.append({
                    "driverId": driver_id,
                    "abbreviation": abbr,
                    "number": "",
                    "teamName": "",
                    "color": "#808080",
                })

    # Position history from laps at 1s intervals
    total_laps = getattr(session, "total_laps", None) or 60
    laps_df = session.laps
    if laps_df is None or laps_df.empty:
        return None

    position_history = _build_position_history(laps_df, drivers_list, total_laps)
    if not position_history:
        return None

    duration_seconds = 0
    if position_history:
        duration_seconds = int(position_history[-1]["time"])

    return {
        "year": year,
        "round": round_num,
        "name": str(getattr(event, "EventName", "") or getattr(event, "OfficialEventName", "") or "Race"),
        "circuitId": circuit_id,
        "trackSvgPath": track_svg_path,
        "sessionStartTime": session_start_str,
        "durationSeconds": duration_seconds,
        "drivers": drivers_list,
        "positionHistory": position_history,
    }


def get_race_data_with_timeout(
    year: int, round_num: int
) -> tuple[dict[str, Any] | None, bool]:
    """
    Load race data with file cache, in-memory cache, and timeout (BACKEND_SPEC B5, B6).
    Returns (payload_dict, from_cache). payload_dict is None if race not found/no telemetry.
    Raises RaceLoadTimeoutError (504) or RaceLoadUnavailableError (503) on failure.
    Lookup order: (1) file cache, (2) in-memory cache, (3) FastF1; on fetch success, persist to file and memory.
    """
    key = (year, round_num)
    cache_path = _race_cache_file_path(year, round_num)

    # 1. File cache: if persisted file exists, read and serve (fast path)
    file_payload = _read_race_from_file(cache_path)
    if file_payload is not None:
        logger.info("Race data file cache hit for year=%s round=%s", year, round_num)
        # Optional: fill in-memory cache for same-process repeat requests
        if key not in _race_data_cache:
            if len(_race_data_cache) >= RACE_CACHE_MAX_ENTRIES:
                first_key = next(iter(_race_data_cache))
                del _race_data_cache[first_key]
            _race_data_cache[key] = file_payload
        return file_payload.copy(), True

    # 2. In-memory cache
    if key in _race_data_cache:
        logger.info("Race data memory cache hit for year=%s round=%s", year, round_num)
        return _race_data_cache[key].copy(), True

    # 3. Fetch from FastF1 with timeout
    logger.info(
        "Loading race data for year=%s round=%s (timeout=%ss); this may take 2–3 minutes on first load.",
        year, round_num, RACE_LOAD_TIMEOUT_SECONDS,
    )
    future = _executor.submit(get_race_data, year, round_num)
    try:
        payload = future.result(timeout=RACE_LOAD_TIMEOUT_SECONDS)
    except FuturesTimeoutError:
        logger.warning("Race data load timed out for year=%s round=%s", year, round_num)
        raise RaceLoadTimeoutError(
            "Race data request timed out. The external data source is slow; please try again."
        ) from None
    except Exception as e:
        logger.exception("Race data load failed for year=%s round=%s: %s", year, round_num, e)
        raise RaceLoadUnavailableError(
            "Race data is temporarily unavailable. Please try again later."
        ) from e

    if payload is None:
        return None, False

    logger.info("Race data loaded successfully for year=%s round=%s", year, round_num)
    # Persist to file (B6)
    try:
        _write_race_to_file(cache_path, payload)
    except OSError as e:
        logger.warning("Failed to write race cache file %s: %s", cache_path, e)
    # In-memory cache (bounded size)
    if len(_race_data_cache) >= RACE_CACHE_MAX_ENTRIES:
        first_key = next(iter(_race_data_cache))
        del _race_data_cache[first_key]
    _race_data_cache[key] = payload

    return payload, False


def _build_position_history(
    laps: pd.DataFrame,
    drivers_list: list[dict[str, Any]],
    total_laps: int,
    interval_seconds: int = 1,
) -> list[dict[str, Any]]:
    """
    Sample position history every interval_seconds.
    Each snapshot: time (s), and per driver: position, totalRaceTimeMs, distanceAlongTrack (0-1 over whole race).
    """
    driver_ids = [d["driverId"] for d in drivers_list]
    abbr_to_id = {d["abbreviation"]: d["driverId"] for d in drivers_list}

    # Lap start/end and position per driver per lap
    # laps columns: DriverNumber or Driver (abbrev), LapNumber, LapStartTime, LapTime, Position
    if "LapStartTime" not in laps.columns or "Position" not in laps.columns:
        return []

    # Normalize lap times to seconds from session start
    def to_seconds(t):
        if t is None or (isinstance(t, float) and pd.isna(t)):
            return 0.0
        if hasattr(t, "total_seconds"):
            return t.total_seconds()
        return float(t)

    laps = laps.copy()
    laps["LapStartSec"] = laps["LapStartTime"].apply(to_seconds)
    laps["LapTimeSec"] = laps["LapTime"].apply(lambda x: to_seconds(x) if x is not None else 0)
    laps["LapEndSec"] = laps["LapStartSec"] + laps["LapTimeSec"]
    # Driver key: prefer 'Driver' (abbrev), else DriverNumber
    if "Driver" in laps.columns:
        laps["DriverId"] = laps["Driver"].astype(str).str.strip().map(lambda x: abbr_to_id.get(x, x.lower()))
    else:
        laps["DriverId"] = laps["DriverNumber"].astype(str).str.strip().map(lambda x: abbr_to_id.get(x, x.lower()))

    max_time_sec = 0.0
    if not laps["LapEndSec"].empty:
        max_time_sec = float(laps["LapEndSec"].max())
    if max_time_sec <= 0:
        max_time_sec = total_laps * 90.0  # fallback ~90s per lap

    history: list[dict[str, Any]] = []
    t = 0
    while t <= max_time_sec:
        positions: list[dict[str, Any]] = []
        for dr in drivers_list:
            driver_id = dr["driverId"]
            driver_laps = laps[laps["DriverId"] == driver_id].sort_values("LapNumber")
            if driver_laps.empty:
                positions.append({
                    "driverId": driver_id,
                    "position": 20,
                    "totalRaceTimeMs": 0,
                    "distanceAlongTrack": 0.0,
                })
                continue

            # Current lap at time t: lap where LapStartSec <= t < LapEndSec
            current = driver_laps[(driver_laps["LapStartSec"] <= t) & (driver_laps["LapEndSec"] > t)]
            if current.empty:
                # Before first lap or after last lap
                first = driver_laps.iloc[0]
                if t < first["LapStartSec"]:
                    pos = int(first["Position"]) if not pd.isna(first["Position"]) else 20
                    positions.append({
                        "driverId": driver_id,
                        "position": pos,
                        "totalRaceTimeMs": 0,
                        "distanceAlongTrack": 0.0,
                    })
                else:
                    last = driver_laps.iloc[-1]
                    pos = int(last["Position"]) if not pd.isna(last["Position"]) else 20
                    lap_no = int(last["LapNumber"])
                    lap_time_sec = last["LapTimeSec"]
                    cum_sec = driver_laps["LapTimeSec"].sum()
                    dist = min(1.0, (lap_no + 1) / total_laps) if total_laps else 0
                    positions.append({
                        "driverId": driver_id,
                        "position": pos,
                        "totalRaceTimeMs": int(cum_sec * 1000),
                        "distanceAlongTrack": round(dist, 4),
                    })
                continue

            row = current.iloc[0]
            lap_no = int(row["LapNumber"])
            lap_start = row["LapStartSec"]
            lap_time_sec = row["LapTimeSec"]
            pos = row["Position"]
            if pd.isna(pos):
                pos = 20
            pos = int(pos)

            # Cumulative race time: sum of completed lap times + fraction of current lap
            completed = driver_laps[driver_laps["LapEndSec"] <= t]
            cum_sec = completed["LapTimeSec"].sum()
            fraction = (t - lap_start) / lap_time_sec if lap_time_sec > 0 else 0
            fraction = max(0, min(1, fraction))
            cum_sec += fraction * lap_time_sec
            total_race_time_ms = int(cum_sec * 1000)

            # distanceAlongTrack: 0 = start, 1 = end of race (normalized over total_laps)
            lap_fraction = (t - lap_start) / lap_time_sec if lap_time_sec > 0 else 0
            lap_fraction = max(0, min(1, lap_fraction))
            distance = (lap_no - 1 + lap_fraction) / total_laps if total_laps else 0
            distance = max(0.0, min(1.0, round(distance, 4)))

            positions.append({
                "driverId": driver_id,
                "position": pos,
                "totalRaceTimeMs": total_race_time_ms,
                "distanceAlongTrack": distance,
            })

        # Ensure positions 1-N (sort by total race time ascending = order on track)
        positions.sort(key=lambda p: (p["totalRaceTimeMs"], p["driverId"]))
        for i, p in enumerate(positions):
            p["position"] = i + 1
        # Return in stable order by driverId for consistent API response
        positions.sort(key=lambda p: p["driverId"])

        history.append({"time": t, "positions": positions})
        t += interval_seconds

    return history
