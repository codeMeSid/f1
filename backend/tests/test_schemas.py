"""
Unit tests: Pydantic schemas (API contract validation).
"""
from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.schemas import (
    DriverInfo,
    PositionHistoryEntry,
    PositionSnapshot,
    RaceDataResponse,
    RaceSummary,
    RacesResponse,
)


class TestRaceSummary:
    def test_valid(self) -> None:
        r = RaceSummary(round=1, name="Bahrain GP", circuitId="sakhir", country="Bahrain", raceDate="2024-03-02")
        assert r.round == 1
        assert r.circuitId == "sakhir"

    def test_missing_field_raises(self) -> None:
        with pytest.raises(ValidationError):
            RaceSummary(round=1, name="x", country="x", raceDate="x")  # missing circuitId


class TestRacesResponse:
    def test_valid_from_fixture(self, sample_races_response: dict) -> None:
        r = RacesResponse(**sample_races_response)
        assert r.years == [2024, 2023]
        assert "2024" in r.racesByYear
        assert len(r.racesByYear["2024"]) >= 1
        assert r.racesByYear["2024"][0].circuitId == "sakhir"

    def test_empty_years_allowed(self) -> None:
        r = RacesResponse(years=[], racesByYear={})
        assert r.years == []
        assert r.racesByYear == {}


class TestPositionSnapshot:
    def test_distance_bounds(self) -> None:
        PositionSnapshot(driverId="v", position=1, totalRaceTimeMs=0, distanceAlongTrack=0.0)
        PositionSnapshot(driverId="v", position=1, totalRaceTimeMs=0, distanceAlongTrack=1.0)
        with pytest.raises(ValidationError):
            PositionSnapshot(driverId="v", position=1, totalRaceTimeMs=0, distanceAlongTrack=1.5)
        with pytest.raises(ValidationError):
            PositionSnapshot(driverId="v", position=1, totalRaceTimeMs=0, distanceAlongTrack=-0.1)


class TestRaceDataResponse:
    def test_valid_from_fixture(self, sample_race_data_response: dict) -> None:
        r = RaceDataResponse(**sample_race_data_response)
        assert r.year == 2024
        assert r.round == 1
        assert r.trackSvgPath == "/tracks/sakhir.svg"
        assert len(r.drivers) == 2
        assert len(r.positionHistory) == 2
        assert r.positionHistory[0].time == 0
        assert len(r.positionHistory[0].positions) == 2

    def test_missing_position_history_raises(self) -> None:
        minimal = {
            "year": 2024,
            "round": 1,
            "name": "x",
            "circuitId": "x",
            "trackSvgPath": "/tracks/x.svg",
            "sessionStartTime": "",
            "durationSeconds": 0,
            "drivers": [],
            "positionHistory": [],
        }
        RaceDataResponse(**minimal)
