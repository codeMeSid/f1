"""
Tests for race telemetry file cache (BACKEND_SPEC B6).

Verifies: on cache miss, successful FastF1 load results in a persisted JSON file;
on cache hit, payload is served from file and FastF1 is not called.
Uses a temporary directory for RACE_CACHE_DIR so the repo is not polluted.
"""
from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

import pytest

from app.services import fastf1_service


# Minimal valid race payload for cache write/read tests
SAMPLE_PAYLOAD = {
    "year": 2024,
    "round": 2,
    "name": "Saudi Arabian Grand Prix",
    "circuitId": "jeddah",
    "trackSvgPath": "/tracks/jeddah.svg",
    "sessionStartTime": "2024-03-09T17:00:00Z",
    "durationSeconds": 100,
    "drivers": [
        {"driverId": "verstappen", "abbreviation": "VER", "number": "1", "teamName": "Red Bull Racing", "color": "#0600EF"},
    ],
    "positionHistory": [
        {"time": 0, "positions": [{"driverId": "verstappen", "position": 1, "totalRaceTimeMs": 0, "distanceAlongTrack": 0.0}]},
    ],
}


@pytest.fixture
def cache_dir(tmp_path: Path):
    """Temporary directory for race cache; patched into the service."""
    return tmp_path / "race_cache"


@pytest.fixture
def patch_cache_dir(cache_dir: Path):
    """Patch RACE_CACHE_DIR in fastf1_service to use tmp dir."""
    with patch.object(fastf1_service, "RACE_CACHE_DIR", str(cache_dir)):
        yield cache_dir


@pytest.fixture(autouse=True)
def clear_memory_cache():
    """Clear in-memory race cache so file/mock paths are exercised."""
    before = len(fastf1_service._race_data_cache)
    yield
    # Remove only keys we might have added in tests (2024, 2) and (2024, 3)
    for key in [(2024, 2), (2024, 3)]:
        fastf1_service._race_data_cache.pop(key, None)


class TestRaceFileCacheMiss:
    """When no cache file exists, fetch from FastF1 and persist to file."""

    def test_successful_load_writes_cache_file(
        self,
        patch_cache_dir: Path,
    ) -> None:
        with patch.object(fastf1_service, "get_race_data", return_value=SAMPLE_PAYLOAD):
            payload, from_cache = fastf1_service.get_race_data_with_timeout(2024, 2)
        assert payload is not None
        assert from_cache is False
        assert payload["year"] == 2024
        assert payload["round"] == 2
        cache_file = patch_cache_dir / "2024_2.json"
        assert cache_file.is_file()
        with open(cache_file, encoding="utf-8") as f:
            stored = json.load(f)
        assert stored == SAMPLE_PAYLOAD

    def test_cache_file_contents_match_api_response(
        self,
        patch_cache_dir: Path,
    ) -> None:
        with patch.object(fastf1_service, "get_race_data", return_value=SAMPLE_PAYLOAD):
            fastf1_service.get_race_data_with_timeout(2024, 2)
        cache_file = patch_cache_dir / "2024_2.json"
        with open(cache_file, encoding="utf-8") as f:
            stored = json.load(f)
        from app.schemas import RaceDataResponse
        RaceDataResponse(**stored)


class TestRaceFileCacheHit:
    """When cache file exists, serve from file and do not call FastF1."""

    def test_serves_from_file_and_does_not_call_fastf1(
        self,
        patch_cache_dir: Path,
    ) -> None:
        cache_file = patch_cache_dir / "2024_3.json"
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        modified = {**SAMPLE_PAYLOAD, "round": 3}
        cache_file.write_text(json.dumps(modified, indent=2), encoding="utf-8")

        get_race_data_called = []

        def track_get_race_data(year: int, round_num: int):
            get_race_data_called.append((year, round_num))
            return SAMPLE_PAYLOAD

        with patch.object(fastf1_service, "get_race_data", side_effect=track_get_race_data):
            payload, from_cache = fastf1_service.get_race_data_with_timeout(2024, 3)
        assert payload is not None
        assert from_cache is True
        assert payload["round"] == 3
        assert get_race_data_called == [], "get_race_data must not be called when file cache hits"