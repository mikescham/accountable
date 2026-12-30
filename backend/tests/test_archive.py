import pytest
from backend.errors import DomainError
from datetime import date
from sqlalchemy import select
from backend.schema import contacts, deals, organizations, stage_events
from backend.schemas import ActivityCreate, ActivityPatch, ContactPatch, DealCreate
from backend.services.records import (
    archive,
    create_activity,
    create_deal,
    restore,
    update_record,
)
from backend.tests.test_transitions import setup_deal


def test_data_02_restore_preserves_state_and_appends(database, monkeypatch):
    with database.begin() as conn:
        first, _ = setup_deal(conn, stage="won", probability=37)
        archived = archive(conn, "deals", first["id"])
        second = create_deal(
            conn,
            DealCreate(
                name="Another",
                organization_id=first["organization_id"],
                main_contact_id=first["main_contact_id"],
                stage="won",
                value_cents=200,
                expected_close_date=date(2026, 7, 1),
            ),
        )
        monkeypatch.setenv("ACCOUNTABLE_TEST_NOW", "2026-07-12T12:00:00Z")
        restored = restore(conn, "deals", first["id"])
        for field in (
            "stage",
            "probability",
            "value_cents",
            "expected_close_date",
            "actual_close_date",
            "main_contact_id",
            "organization_id",
        ):
            assert restored[field] == archived[field] == first[field]
        cards = (
            conn.execute(
                select(deals.c.id)
                .where(deals.c.stage == "won", deals.c.archived_at.is_(None))
                .order_by(deals.c.position)
            )
            .scalars()
            .all()
        )
        assert cards == [second["id"], first["id"]]
        assert conn.execute(select(stage_events)).all() == []


@pytest.mark.parametrize("stage", ["new", "won", "lost"])
def test_data_02_archived_links_and_business_state_survive_restore(
    database, monkeypatch, stage
):
    with database.begin() as conn:
        deal, person = setup_deal(conn, stage=stage, probability=37)
        activity = create_activity(
            conn,
            ActivityCreate(
                type="note",
                deal_id=deal["id"],
                description="Reminder",
                occurred_at="2026-06-11T12:00:00Z",
                follow_up_date=date(2026, 6, 15),
                done=False,
            ),
        )
        archive(conn, "organizations", deal["organization_id"])
        archive(conn, "contacts", person["id"])
        archive(conn, "deals", deal["id"])
        changed = update_record(
            conn, "activities", activity["id"], ActivityPatch(done=True)
        )
        assert changed["done"] is True
        archive(conn, "activities", activity["id"])
        monkeypatch.setenv("ACCOUNTABLE_TEST_NOW", "2026-07-15T12:00:00Z")
        restored_activity = restore(conn, "activities", activity["id"])
        restored_deal = restore(conn, "deals", deal["id"])
        restored_person = restore(conn, "contacts", person["id"])
        assert restored_activity["done"] and restored_activity["deal_id"] == deal["id"]
        assert restored_person["organization_id"] == deal["organization_id"]
        assert restored_person["status"] == person["status"]
        for key in (
            "stage",
            "probability",
            "value_cents",
            "expected_close_date",
            "actual_close_date",
            "organization_id",
            "main_contact_id",
        ):
            assert restored_deal[key] == deal[key]
        assert (
            conn.execute(
                select(organizations.c.archived_at).where(
                    organizations.c.id == deal["organization_id"]
                )
            ).scalar_one()
            is not None
        )
        assert conn.execute(select(stage_events)).all() == []


def test_data_02_archive_does_not_cascade_and_archived_record_rejects_edit(database):
    with database.begin() as conn:
        deal, person = setup_deal(conn)
        archive(conn, "organizations", deal["organization_id"])
        assert (
            conn.execute(
                select(contacts.c.archived_at).where(contacts.c.id == person["id"])
            ).scalar_one()
            is None
        )
        assert (
            conn.execute(
                select(deals.c.archived_at).where(deals.c.id == deal["id"])
            ).scalar_one()
            is None
        )
        archive(conn, "contacts", person["id"])
        with pytest.raises(DomainError, match="Restore"):
            update_record(conn, "contacts", person["id"], ContactPatch(name="Changed"))
