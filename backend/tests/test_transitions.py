from datetime import date

import pytest
from sqlalchemy import select
from backend.schemas import ContactCreate, DealCreate, OrganizationCreate
from backend.schema import stage_events
from backend.services.records import (
    STAGES,
    DEFAULT_PROBABILITY,
    change_stage,
    create_contact,
    create_deal,
    create_organization,
)


def setup_deal(conn, stage="new", probability=None):
    org = create_organization(conn, OrganizationCreate(name="Org"))
    contact = create_contact(
        conn, ContactCreate(name="Person", organization_id=org["id"], status="lead")
    )
    deal = create_deal(
        conn,
        DealCreate(
            name="Deal",
            organization_id=org["id"],
            main_contact_id=contact["id"],
            stage=stage,
            value_cents=1000,
            probability=probability,
            expected_close_date=date(2026, 6, 1),
        ),
    )
    return deal, contact


@pytest.mark.parametrize("stage", STAGES)
def test_stage_01_defaults_and_closed_creation(database, stage):
    with database.begin() as conn:
        deal, _ = setup_deal(conn, stage)
        assert deal["probability"] == DEFAULT_PROBABILITY[stage]
        assert deal["actual_close_date"] == (
            date(2026, 6, 12) if stage in ("won", "lost") else None
        )
        assert conn.execute(select(stage_events)).all() == []


def test_stage_02_and_03_transition_and_same_stage(database, monkeypatch):
    with database.begin() as conn:
        deal, contact = setup_deal(conn, probability=42)
        unchanged = change_stage(conn, deal["id"], "new", 0)
        assert unchanged["probability"] == 42
        assert conn.execute(select(stage_events)).all() == []
        closed = change_stage(conn, deal["id"], "won")
        assert (closed["probability"], closed["actual_close_date"]) == (
            100,
            date(2026, 6, 12),
        )
        monkeypatch.setenv("ACCOUNTABLE_TEST_NOW", "2026-06-13T12:00:00Z")
        lost = change_stage(conn, deal["id"], "lost")
        assert (lost["probability"], lost["actual_close_date"]) == (
            0,
            date(2026, 6, 13),
        )
        reopened = change_stage(conn, deal["id"], "proposal")
        assert (reopened["probability"], reopened["actual_close_date"]) == (50, None)
        events = (
            conn.execute(select(stage_events).order_by(stage_events.c.occurred_at))
            .mappings()
            .all()
        )
        assert len(events) == 3
        assert all(e["main_contact_id"] == contact["id"] for e in events)
        assert {(e["previous_stage"], e["new_stage"]) for e in events} == {
            ("new", "won"),
            ("won", "lost"),
            ("lost", "proposal"),
        }


@pytest.mark.parametrize("source", STAGES)
@pytest.mark.parametrize("destination", STAGES)
def test_stage_01_02_03_every_stage_pair(database, monkeypatch, source, destination):
    with database.begin() as conn:
        deal, contact = setup_deal(conn, stage=source, probability=37)
        monkeypatch.setenv("ACCOUNTABLE_TEST_NOW", "2026-06-13T12:00:00Z")
        result = change_stage(conn, deal["id"], destination, 0)
        events = conn.execute(select(stage_events)).mappings().all()
        if source == destination:
            assert result["probability"] == 37
            assert result["actual_close_date"] == deal["actual_close_date"]
            assert not events
        else:
            assert result["probability"] == DEFAULT_PROBABILITY[destination]
            assert result["actual_close_date"] == (
                date(2026, 6, 13) if destination in ("won", "lost") else None
            )
            assert len(events) == 1
            assert (
                events[0]["previous_stage"],
                events[0]["new_stage"],
                events[0]["main_contact_id"],
            ) == (source, destination, contact["id"])
