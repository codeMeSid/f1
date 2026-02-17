"""
Pytest fixtures for backend tests.
"""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client() -> TestClient:
    """FastAPI test client."""
    return TestClient(app)


@pytest.fixture
def sample_races_response() -> dict:
    """Minimal valid GET /api/races response for contract checks."""
    return {
        "years": [2024, 2023],
        "racesByYear": {
            "2024": [
                {
                    "round": 1,
                    "name": "Bahrain Grand Prix",
                    "circuitId": "sakhir",
                    "country": "Bahrain",
                    "raceDate": "2024-03-02",
                },
            ],
            "2023": [
                {
                    "round": 1,
                    "name": "Bahrain Grand Prix",
                    "circuitId": "sakhir",
                    "country": "Bahrain",
                    "raceDate": "2023-03-05",
                },
            ],
        },
    }


@pytest.fixture
def sample_race_data_response() -> dict:
    """Minimal valid GET /api/race response for contract checks."""
    return {
        "year": 2024,
        "round": 1,
        "name": "Bahrain Grand Prix",
        "circuitId": "sakhir",
        "trackSvgPath": "/tracks/sakhir.svg",
        "sessionStartTime": "2024-03-02T15:00:00Z",
        "durationSeconds": 100,
        "drivers": [
            {
                "driverId": "verstappen",
                "abbreviation": "VER",
                "number": "1",
                "teamName": "Red Bull Racing",
                "color": "#0600EF",
            },
            {
                "driverId": "perez",
                "abbreviation": "PER",
                "number": "11",
                "teamName": "Red Bull Racing",
                "color": "#0600EF",
            },
        ],
        "positionHistory": [
            {
                "time": 0,
                "positions": [
                    {"driverId": "verstappen", "position": 1, "totalRaceTimeMs": 0, "distanceAlongTrack": 0.0},
                    {"driverId": "perez", "position": 2, "totalRaceTimeMs": 0, "distanceAlongTrack": 0.0},
                ],
            },
            {
                "time": 1,
                "positions": [
                    {"driverId": "verstappen", "position": 1, "totalRaceTimeMs": 1010, "distanceAlongTrack": 0.01},
                    {"driverId": "perez", "position": 2, "totalRaceTimeMs": 1015, "distanceAlongTrack": 0.009},
                ],
            },
        ],
    }
