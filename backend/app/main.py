"""
F1 Race Visualization API — FastAPI app.

Endpoints:
  GET /api/races       — years and racesByYear (single response)
  GET /api/race        — race data (metadata + positionHistory) by year & round
"""
from __future__ import annotations

import logging

from fastapi import FastAPI, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware

from app.schemas import RaceDataResponse, RacesResponse
from app.services.fastf1_service import (
    RaceLoadTimeoutError,
    RaceLoadUnavailableError,
    get_race_data_with_timeout,
    get_races_response,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="F1 Race Visualization API",
    description="Years, races, and race telemetry for F1 race replay frontend.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/races", response_model=RacesResponse)
def list_races() -> RacesResponse:
    """
    List available years and all races by year in a single response.
    years: sorted descending. racesByYear: year (string) -> list of races (round, name, circuitId, country, raceDate).
    """
    data = get_races_response()
    return RacesResponse(**data)


@app.get(
    "/api/race",
    response_model=RaceDataResponse,
    responses={
        404: {"description": "Race not found or no telemetry available"},
        503: {"description": "Race data temporarily unavailable (external API failure); retry later"},
        504: {"description": "Race data request timed out; retry later"},
        500: {"description": "Internal error (e.g. response validation failed)"},
    },
)
def get_race(
    response: Response,
    year: int = Query(..., description="Season year"),
    round: int = Query(..., ge=1, le=24, description="Race round (1-24)"),
) -> RaceDataResponse:
    """
    Get full race data for playback: metadata, drivers, positionHistory (time, position, totalRaceTimeMs, distanceAlongTrack).
    Responses are cached in memory by (year, round); repeat requests for the same race return immediately (X-Cache: HIT).
    Returns 404 if race not found or no telemetry.
    Returns 504 if the backend times out while loading from the external data source.
    Returns 503 if the external data source is unavailable; retry later.
    """
    logger.info("GET /api/race year=%s round=%s – request received", year, round)
    try:
        payload, from_cache = get_race_data_with_timeout(year, round)
    except RaceLoadTimeoutError as e:
        logger.warning("GET /api/race year=%s round=%s – timeout", year, round)
        raise HTTPException(status_code=504, detail=str(e)) from e
    except RaceLoadUnavailableError as e:
        logger.warning("GET /api/race year=%s round=%s – unavailable: %s", year, round, e)
        raise HTTPException(status_code=503, detail=str(e)) from e
    if payload is None:
        logger.info("GET /api/race year=%s round=%s – not found (404)", year, round)
        raise HTTPException(status_code=404, detail="Race not found or no telemetry available")
    response.headers["X-Cache"] = "HIT" if from_cache else "MISS"
    try:
        return RaceDataResponse(**payload)
    except Exception as e:
        logger.exception("GET /api/race year=%s round=%s – response validation failed: %s", year, round, e)
        raise HTTPException(
            status_code=500,
            detail="Race data validation error. Please try again or report the issue.",
        ) from e


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
