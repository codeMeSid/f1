"""
Pydantic schemas for API request/response. Matches BACKEND_SPEC.
"""
from __future__ import annotations

from pydantic import BaseModel, Field


# --- GET /api/races ---


class RaceSummary(BaseModel):
    round: int
    name: str
    circuitId: str
    country: str
    raceDate: str


class RacesResponse(BaseModel):
    years: list[int] = Field(description="Sorted descending (most recent first)")
    racesByYear: dict[str, list[RaceSummary]] = Field(
        description="Year (string) -> list of races for that year, ordered by round"
    )


# --- GET /api/race ---


class DriverInfo(BaseModel):
    driverId: str
    abbreviation: str
    number: str
    teamName: str
    color: str


class PositionSnapshot(BaseModel):
    driverId: str
    position: int
    totalRaceTimeMs: int
    distanceAlongTrack: float = Field(
        ge=0,
        le=1,
        description="0 = race start, 1 = race end (normalized over total laps)",
    )


class PositionHistoryEntry(BaseModel):
    time: int = Field(description="Seconds since race start")
    positions: list[PositionSnapshot]


class RaceDataResponse(BaseModel):
    year: int
    round: int
    name: str
    circuitId: str
    trackSvgPath: str
    sessionStartTime: str
    durationSeconds: int
    drivers: list[DriverInfo]
    positionHistory: list[PositionHistoryEntry]
