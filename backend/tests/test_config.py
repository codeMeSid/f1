"""
Unit tests: app.config (circuit ID mapping).
"""
from __future__ import annotations

import pytest

from app.config import CIRCUIT_TO_TRACK, get_circuit_id


class TestGetCircuitId:
    """get_circuit_id resolves circuitId from Location or EventName."""

    def test_location_primary(self) -> None:
        assert get_circuit_id("Monaco", None) == "monaco"
        assert get_circuit_id("Melbourne", None) == "melbourne"
        assert get_circuit_id("Sakhir", None) == "sakhir"

    def test_location_case_insensitive(self) -> None:
        assert get_circuit_id("MONACO", None) == "monaco"
        assert get_circuit_id("  spa  ", None) == "spa-francorchamps"

    def test_event_name_with_grand_prix_stripped(self) -> None:
        # "British Grand Prix" -> "british" not in map; try full name
        assert get_circuit_id(None, "Monaco Grand Prix") == "monaco"  # monaco in map

    def test_event_name_fallback(self) -> None:
        assert get_circuit_id(None, "Monaco") == "monaco"

    def test_bahrain_maps_to_sakhir(self) -> None:
        assert get_circuit_id("Bahrain", None) == "sakhir"

    def test_unknown_location_slugified(self) -> None:
        assert get_circuit_id("New Circuit", None) == "new_circuit"

    def test_both_none_returns_unknown(self) -> None:
        assert get_circuit_id(None, None) == "unknown"

    def test_empty_strings_treated_as_none(self) -> None:
        assert get_circuit_id("", "") == "unknown"
        assert get_circuit_id("Monaco", "") == "monaco"
