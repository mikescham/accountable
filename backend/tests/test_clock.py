from datetime import UTC, date, datetime

import pytest
from backend.clock import now, today


def test_qa_02_controlled_clock(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_MODE", "1")
    monkeypatch.setenv("ACCOUNTABLE_TEST_NOW", "2026-12-31T23:30:00Z")
    monkeypatch.setenv("TZ", "UTC")
    assert now() == datetime(2026, 12, 31, 23, 30, tzinfo=UTC)
    assert today() == date(2026, 12, 31)


def test_qa_02_fixed_clock_rejected_in_normal_mode(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_TEST_MODE", raising=False)
    monkeypatch.setenv("ACCOUNTABLE_TEST_NOW", "2026-12-31T23:30:00Z")
    with pytest.raises(RuntimeError, match="test mode"):
        now()
