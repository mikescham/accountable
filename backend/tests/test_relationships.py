from datetime import date
import pytest
from backend.errors import DomainError
from backend.schemas import (
    ActivityCreate,
    ActivityPatch,
    ContactCreate,
    ContactPatch,
    DealCreate,
    DealPatch,
    OrganizationCreate,
)
from backend.services.records import (
    archive,
    create_activity,
    create_contact,
    create_deal,
    create_organization,
    restore,
    update_record,
)


def test_data_04_fixed_and_matching_relationships(database):
    with database.begin() as conn:
        one = create_organization(conn, OrganizationCreate(name="One"))
        two = create_organization(conn, OrganizationCreate(name="Two"))
        person = create_contact(
            conn, ContactCreate(name="Name", organization_id=one["id"], status="lead")
        )
        duplicate = create_contact(
            conn, ContactCreate(name="Name", organization_id=two["id"], status="lead")
        )
        with pytest.raises(DomainError, match="Organization cannot be changed"):
            update_record(
                conn, "contacts", person["id"], ContactPatch(organization_id=two["id"])
            )
        with pytest.raises(DomainError, match="belong"):
            create_deal(
                conn,
                DealCreate(
                    name="Bad",
                    organization_id=one["id"],
                    main_contact_id=duplicate["id"],
                    stage="new",
                    value_cents=1,
                    expected_close_date=date(2026, 6, 30),
                ),
            )
        deal = create_deal(
            conn,
            DealCreate(
                name="Deal",
                organization_id=one["id"],
                main_contact_id=person["id"],
                stage="new",
                value_cents=1,
                expected_close_date=date(2026, 6, 30),
            ),
        )
        archive(conn, "contacts", person["id"])
        updated = update_record(conn, "deals", deal["id"], DealPatch(name="Updated"))
        assert updated["main_contact_id"] == person["id"]
        with pytest.raises(DomainError, match="active"):
            create_deal(
                conn,
                DealCreate(
                    name="New",
                    organization_id=one["id"],
                    main_contact_id=person["id"],
                    stage="new",
                    value_cents=1,
                    expected_close_date=date(2026, 6, 30),
                ),
            )
        with pytest.raises(DomainError, match="belong"):
            update_record(
                conn, "deals", deal["id"], DealPatch(main_contact_id=duplicate["id"])
            )


def test_act_02_activity_remains_manageable_under_archived_subject(database):
    with database.begin() as conn:
        org = create_organization(conn, OrganizationCreate(name="Org"))
        person = create_contact(
            conn,
            ContactCreate(name="Name", organization_id=org["id"], status="customer"),
        )
        data = ActivityCreate(
            type="call",
            contact_id=person["id"],
            description="Call",
            occurred_at="2026-06-12T10:00:00Z",
            follow_up_date=date(2026, 6, 13),
        )
        activity = create_activity(conn, data)
        archive(conn, "contacts", person["id"])
        changed = update_record(
            conn,
            "activities",
            activity["id"],
            ActivityPatch(done=True, description="Done"),
        )
        assert changed["done"] and changed["description"] == "Done"
        archive(conn, "activities", activity["id"])
        with pytest.raises(DomainError, match="Restore"):
            update_record(conn, "activities", activity["id"], ActivityPatch(done=False))
        restored = restore(conn, "activities", activity["id"])
        assert restored["done"] and restored["contact_id"] == person["id"]
        with pytest.raises(DomainError, match="active"):
            create_activity(conn, data)
