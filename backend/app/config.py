"""
Backend config: circuit ID mapping and settings.

circuitId maps to track SVG filename (without .svg).
distanceAlongTrack convention: 0 = race start, 1 = race end (normalized over total laps).
"""
from __future__ import annotations

import os


def _env_int(key: str, default: int) -> int:
    val = os.environ.get(key)
    if val is None:
        return default
    try:
        return max(1, int(val))
    except ValueError:
        return default


# Race data load: timeout for FastF1 session load (seconds).
# First load (schedule + session + laps + position history) can take 2–3 minutes.
# Override with env: RACE_LOAD_TIMEOUT_SECONDS (e.g. 300 for 5 min).
RACE_LOAD_TIMEOUT_SECONDS = _env_int("RACE_LOAD_TIMEOUT_SECONDS", 180)

# Race telemetry file cache: directory for persisted JSON payloads (B6).
# Files are named {year}_{round}.json. Directory is created on first write.
# Override with env: RACE_CACHE_DIR (default: ./data/race_cache, relative to process cwd).
RACE_CACHE_DIR = os.environ.get("RACE_CACHE_DIR", os.path.join(os.getcwd(), "data", "race_cache"))

# In-memory cache: max number of race payloads to keep (year, round) -> payload
RACE_CACHE_MAX_ENTRIES = 50

# Map FastF1 event Location (primary) or EventName to our track SVG id (filename without extension).
# Keys are lowercased for case-insensitive match; value is circuitId used in API and track path.
CIRCUIT_TO_TRACK: dict[str, str] = {
    "melbourne": "melbourne",
    "sakhir": "sakhir",
    "bahrain": "sakhir",
    "shanghai": "shanghai",
    "jeddah": "jeddah",
    "baku": "baku",
    "miami": "miami",
    "imola": "imola",
    "monaco": "monaco",
    "barcelona": "barcelona",
    "montreal": "montréal",
    "montréal": "montréal",
    "red bull ring": "spielberg",
    "spielberg": "spielberg",
    "austria": "spielberg",
    "silverstone": "silverstone",
    "budapest": "budapest",
    "spa": "spa-francorchamps",
    "spa-francorchamps": "spa-francorchamps",
    "belgium": "spa-francorchamps",
    "zandvoort": "zandvoort",
    "monza": "monza",
    "italy": "monza",
    "marina bay": "marina_bay",
    "singapore": "marina_bay",
    "suzuka": "suzuka",
    "japan": "suzuka",
    "lusail": "lusail",
    "qatar": "lusail",
    "austin": "austin",
    "mexico city": "mexico_city",
    "mexico": "mexico_city",
    "são paulo": "são_paulo",
    "interlagos": "são_paulo",
    "brazil": "são_paulo",
    "las vegas": "las_vegas",
    "yas island": "yas_island",
    "abu dhabi": "yas_island",
}


def get_circuit_id(location: str | None, event_name: str | None) -> str:
    """Resolve circuitId from FastF1 Location or EventName. Falls back to slugified name."""
    if location:
        key = location.strip().lower()
        if key in CIRCUIT_TO_TRACK:
            return CIRCUIT_TO_TRACK[key]
    if event_name:
        # Try "British Grand Prix" -> "british"
        key = event_name.strip().lower().replace(" grand prix", "").strip()
        if key in CIRCUIT_TO_TRACK:
            return CIRCUIT_TO_TRACK[key]
        # Try full name
        key = event_name.strip().lower()
        if key in CIRCUIT_TO_TRACK:
            return CIRCUIT_TO_TRACK[key]
    # Fallback: slugify Location
    if location:
        return location.strip().lower().replace(" ", "_").replace("-", "_")
    return "unknown"
