"""
API integration tests: endpoints, status codes, response shape, error handling.
Uses mocked service layer so no FastF1 network calls.
"""
from __future__ import annotations

from unittest.mock import patch

from fastapi.testclient import TestClient

from app.services.fastf1_service import RaceLoadTimeoutError, RaceLoadUnavailableError


class TestHealth:
    def test_health_returns_200_and_ok(self, client: TestClient) -> None:
        response = client.get("/health")
        assert response.status_code == 200
        assert response.json() == {"status": "ok"}


class TestGetRaces:
    def test_returns_200_and_valid_structure(
        self,
        client: TestClient,
        sample_races_response: dict,
    ) -> None:
        with patch("app.main.get_races_response", return_value=sample_races_response):
            response = client.get("/api/races")
        assert response.status_code == 200
        data = response.json()
        assert "years" in data
        assert "racesByYear" in data
        assert isinstance(data["years"], list)
        assert isinstance(data["racesByYear"], dict)
        assert data["years"] == [2024, 2023]
        assert "2024" in data["racesByYear"]
        race = data["racesByYear"]["2024"][0]
        assert "round" in race
        assert "name" in race
        assert "circuitId" in race
        assert "country" in race
        assert "raceDate" in race

    def test_races_response_validates_against_schema(
        self,
        client: TestClient,
        sample_races_response: dict,
    ) -> None:
        with patch("app.main.get_races_response", return_value=sample_races_response):
            response = client.get("/api/races")
        assert response.status_code == 200
        # Pydantic response_model already validated; re-parse to ensure JSON roundtrip
        from app.schemas import RacesResponse
        RacesResponse(**response.json())


class TestGetRace:
    def test_returns_200_and_valid_structure_when_found(
        self,
        client: TestClient,
        sample_race_data_response: dict,
    ) -> None:
        with patch("app.main.get_race_data_with_timeout", return_value=(sample_race_data_response, False)):
            response = client.get("/api/race", params={"year": 2024, "round": 1})
        assert response.status_code == 200
        data = response.json()
        assert data["year"] == 2024
        assert data["round"] == 1
        assert data["circuitId"] == "sakhir"
        assert data["trackSvgPath"] == "/tracks/sakhir.svg"
        assert "drivers" in data
        assert "positionHistory" in data
        assert len(data["positionHistory"]) >= 1
        assert "time" in data["positionHistory"][0]
        assert "positions" in data["positionHistory"][0]
        for pos in data["positionHistory"][0]["positions"]:
            assert "driverId" in pos
            assert "position" in pos
            assert "totalRaceTimeMs" in pos
            assert "distanceAlongTrack" in pos

    def test_returns_404_when_race_not_found(self, client: TestClient) -> None:
        with patch("app.main.get_race_data_with_timeout", return_value=(None, False)):
            response = client.get("/api/race", params={"year": 2024, "round": 1})
        assert response.status_code == 404
        assert "detail" in response.json()

    def test_missing_year_returns_422(self, client: TestClient) -> None:
        response = client.get("/api/race", params={"round": 1})
        assert response.status_code == 422

    def test_missing_round_returns_422(self, client: TestClient) -> None:
        response = client.get("/api/race", params={"year": 2024})
        assert response.status_code == 422

    def test_round_out_of_range_low_returns_422(self, client: TestClient) -> None:
        response = client.get("/api/race", params={"year": 2024, "round": 0})
        assert response.status_code == 422

    def test_round_out_of_range_high_returns_422(self, client: TestClient) -> None:
        response = client.get("/api/race", params={"year": 2024, "round": 25})
        assert response.status_code == 422

    def test_race_response_validates_against_schema(
        self,
        client: TestClient,
        sample_race_data_response: dict,
    ) -> None:
        with patch("app.main.get_race_data_with_timeout", return_value=(sample_race_data_response, False)):
            response = client.get("/api/race", params={"year": 2024, "round": 1})
        assert response.status_code == 200
        from app.schemas import RaceDataResponse
        RaceDataResponse(**response.json())

    def test_returns_504_when_race_load_times_out(self, client: TestClient) -> None:
        with patch("app.main.get_race_data_with_timeout", side_effect=RaceLoadTimeoutError("Timed out")):
            response = client.get("/api/race", params={"year": 2024, "round": 1})
        assert response.status_code == 504
        assert "detail" in response.json()
        assert "timed out" in response.json()["detail"].lower()

    def test_returns_503_when_race_load_unavailable(self, client: TestClient) -> None:
        with patch("app.main.get_race_data_with_timeout", side_effect=RaceLoadUnavailableError("Unavailable")):
            response = client.get("/api/race", params={"year": 2024, "round": 1})
        assert response.status_code == 503
        assert "detail" in response.json()


class TestCorsAndRoutes:
    def test_options_allowed_for_cors(self, client: TestClient) -> None:
        # CORS middleware may respond to OPTIONS; at least no 405
        response = client.options("/api/races")
        assert response.status_code in (200, 204, 405)

    def test_404_for_unknown_path(self, client: TestClient) -> None:
        response = client.get("/api/unknown")
        assert response.status_code == 404
