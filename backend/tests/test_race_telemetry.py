"""
Telemetry accuracy tests for GET /api/race response (BACKEND_SPEC B3, B4).

Validates: time-ordered snapshots, positions 1–N per snapshot, distanceAlongTrack in [0,1],
same driver set in every snapshot, durationSeconds consistent with last snapshot.
"""
from __future__ import annotations

from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.schemas import RaceDataResponse


def assert_telemetry_accuracy(data: dict) -> None:
    """
    Assert /api/race response meets telemetry contract (BACKEND_SPEC).
    Raises AssertionError with clear message on failure.
    """
    drivers = data.get("drivers", [])
    driver_ids = {d["driverId"] for d in drivers}
    position_history = data.get("positionHistory", [])
    duration_seconds = data.get("durationSeconds", 0)

    assert len(drivers) >= 1, "At least one driver required"
    assert len(position_history) >= 1, "At least one position snapshot required"

    # Time strictly ascending
    times = [entry["time"] for entry in position_history]
    assert times == sorted(set(times)), "positionHistory.time must be strictly ascending"

    # Last snapshot time <= durationSeconds (seek bar max)
    assert position_history[-1]["time"] <= duration_seconds, (
        f"Last snapshot time {position_history[-1]['time']} must be <= durationSeconds {duration_seconds}"
    )

    for i, entry in enumerate(position_history):
        positions = entry.get("positions", [])
        # Every driver present in every snapshot
        snapshot_driver_ids = {p["driverId"] for p in positions}
        assert snapshot_driver_ids == driver_ids, (
            f"Snapshot {i} (time={entry['time']}): driver set {snapshot_driver_ids} != drivers {driver_ids}"
        )
        # Positions 1–N with no gaps
        position_values = sorted(p["position"] for p in positions)
        expected = list(range(1, len(positions) + 1))
        assert position_values == expected, (
            f"Snapshot {i} (time={entry['time']}): positions must be 1–N with no gaps, got {position_values}"
        )
        for p in positions:
            assert 0 <= p["distanceAlongTrack"] <= 1, (
                f"Snapshot {i} driver {p['driverId']}: distanceAlongTrack must be in [0,1], got {p['distanceAlongTrack']}"
            )
            assert p["totalRaceTimeMs"] >= 0, (
                f"Snapshot {i} driver {p['driverId']}: totalRaceTimeMs must be >= 0, got {p['totalRaceTimeMs']}"
            )


class TestRaceTelemetryAccuracy:
    """Validate telemetry shape and consistency for GET /api/race 200 responses."""

    def test_sample_race_fixture_satisfies_telemetry_contract(
        self,
        client: TestClient,
        sample_race_data_response: dict,
    ) -> None:
        """Fixture data used in API tests must satisfy BACKEND_SPEC telemetry rules."""
        assert_telemetry_accuracy(sample_race_data_response)

    def test_api_race_200_response_satisfies_telemetry_contract(
        self,
        client: TestClient,
        sample_race_data_response: dict,
    ) -> None:
        """GET /api/race 200 response must have accurate telemetry (time order, 1–N positions, distanceAlongTrack in [0,1])."""
        with patch("app.main.get_race_data_with_timeout", return_value=(sample_race_data_response, False)):
            response = client.get("/api/race", params={"year": 2024, "round": 1})
        assert response.status_code == 200
        data = response.json()
        assert_telemetry_accuracy(data)
        # Ensure schema still validates
        RaceDataResponse(**data)

    def test_telemetry_rejects_descending_time(self) -> None:
        """Telemetry with non-ascending time should fail our accuracy check."""
        bad = {
            "drivers": [{"driverId": "a", "abbreviation": "A", "number": "1", "teamName": "X", "color": "#000"}],
            "durationSeconds": 10,
            "positionHistory": [
                {"time": 2, "positions": [{"driverId": "a", "position": 1, "totalRaceTimeMs": 0, "distanceAlongTrack": 0.0}]},
                {"time": 1, "positions": [{"driverId": "a", "position": 1, "totalRaceTimeMs": 1000, "distanceAlongTrack": 0.1}]},
            ],
        }
        with pytest.raises(AssertionError, match="strictly ascending"):
            assert_telemetry_accuracy(bad)

    def test_telemetry_rejects_position_gaps(self) -> None:
        """Positions must be 1–N with no gaps."""
        bad = {
            "drivers": [
                {"driverId": "a", "abbreviation": "A", "number": "1", "teamName": "X", "color": "#000"},
                {"driverId": "b", "abbreviation": "B", "number": "2", "teamName": "X", "color": "#000"},
            ],
            "durationSeconds": 1,
            "positionHistory": [
                {
                    "time": 0,
                    "positions": [
                        {"driverId": "a", "position": 1, "totalRaceTimeMs": 0, "distanceAlongTrack": 0.0},
                        {"driverId": "b", "position": 3, "totalRaceTimeMs": 0, "distanceAlongTrack": 0.0},
                    ],
                },
            ],
        }
        with pytest.raises(AssertionError, match="1–N"):
            assert_telemetry_accuracy(bad)

    def test_telemetry_rejects_distance_out_of_bounds(self) -> None:
        """distanceAlongTrack must be in [0, 1]."""
        bad = {
            "drivers": [{"driverId": "a", "abbreviation": "A", "number": "1", "teamName": "X", "color": "#000"}],
            "durationSeconds": 1,
            "positionHistory": [
                {"time": 0, "positions": [{"driverId": "a", "position": 1, "totalRaceTimeMs": 0, "distanceAlongTrack": 1.5}]},
            ],
        }
        with pytest.raises(AssertionError, match="distanceAlongTrack"):
            assert_telemetry_accuracy(bad)

    @pytest.mark.integration
    @pytest.mark.skip(reason="Requires live backend and FastF1; run with: pytest -m integration --run-live (or unskip)")
    def test_live_api_race_telemetry_accuracy(self, client: TestClient) -> None:
        """Optional: hit real GET /api/race and validate telemetry. Run only with live backend + network."""
        response = client.get("/api/race", params={"year": 2024, "round": 1})
        if response.status_code != 200:
            pytest.skip(f"Live API returned {response.status_code}; ensure backend is up and FastF1 has data")
        assert_telemetry_accuracy(response.json())
