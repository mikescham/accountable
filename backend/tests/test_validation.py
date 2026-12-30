from datetime import date
from typing import cast

import pytest
from pydantic import ValidationError
from backend.schemas import (
    ActivityCreate,
    ContactCreate,
    DealCreate,
    OrganizationCreate,
    Status,
)


def test_data_03_required_trimmed_text_and_server_fields():
    assert OrganizationCreate(name="  Example  ").name == "Example"
    for fields in [dict(name="  "), dict(name="Example", id="client")]:
        with pytest.raises(ValidationError):
            OrganizationCreate(**fields)


def test_data_03_contact_enum_and_email():
    assert (
        ContactCreate(name=" A ", organization_id="o", status="lead", email=" ").email
        is None
    )
    for changes in [dict(status="bad"), dict(email="not-an-email")]:
        with pytest.raises(ValidationError):
            values = (
                dict(name="A", organization_id="o", status=cast(Status, "lead"))
                | changes
            )
            values["status"] = cast(Status, values["status"])
            ContactCreate(**values)


@pytest.mark.parametrize(
    "changes",
    [
        dict(value_cents=-1),
        dict(value_cents=1.5),
        dict(probability=101),
        dict(probability=True),
        dict(stage="other"),
        dict(expected_close_date="bad"),
        dict(actual_close_date="2026-01-01"),
    ],
)
def test_data_03_invalid_deal_fields(changes):
    values = dict(
        name="D",
        organization_id="o",
        main_contact_id="c",
        stage="new",
        value_cents=100,
        expected_close_date=date(2026, 1, 1),
    )
    with pytest.raises(ValidationError):
        DealCreate(**(values | changes))


@pytest.mark.parametrize(
    "changes",
    [
        dict(contact_id=None),
        dict(deal_id="d"),
        dict(type="meeting"),
        dict(description=" "),
        dict(occurred_at="2026-01-01T12:00:00"),
    ],
)
def test_data_03_activity_subject_type_and_time(changes):
    values = dict(
        type="note",
        contact_id="c",
        description="Hello",
        occurred_at="2026-01-01T12:00:00Z",
    )
    with pytest.raises(ValidationError):
        ActivityCreate(**(values | changes))


@pytest.mark.parametrize("field", ["id", "created_at", "updated_at", "archived_at"])
def test_api_01_server_managed_fields_are_rejected(field):
    with pytest.raises(ValidationError):
        OrganizationCreate(**{"name": "Example", field: "client-value"})


@pytest.mark.parametrize("status", ["lead", "qualified", "customer"])
def test_data_03_all_contact_statuses(status):
    assert (
        ContactCreate(name="Person", organization_id="org", status=status).status
        == status
    )


@pytest.mark.parametrize("kind", ["note", "call", "email"])
def test_data_03_all_activity_types(kind):
    assert (
        ActivityCreate(
            type=kind,
            deal_id="deal",
            description=" Work ",
            occurred_at="2026-06-12T10:00:00Z",
        ).description
        == "Work"
    )


@pytest.mark.parametrize("value", ["true", 1, 0])
def test_data_03_done_must_be_boolean(value):
    with pytest.raises(ValidationError):
        ActivityCreate(
            type="note",
            contact_id="c",
            description="Task",
            occurred_at="2026-06-12T10:00:00Z",
            done=value,
        )
