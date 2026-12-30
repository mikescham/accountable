"""Deterministic sample records, with dates relative to the local calendar."""

from calendar import monthrange
from datetime import timedelta
from typing import cast

from backend import clock
from backend.schema import deals
from backend.schemas import (
    ActivityCreate,
    ContactCreate,
    DealCreate,
    OrganizationCreate,
    Stage,
)
from backend.services.records import (
    archive,
    create_activity,
    create_contact,
    create_deal,
    create_organization,
)


def month_date(today, months_ago):
    year, month_zero = divmod(today.year * 12 + today.month - 1 - months_ago, 12)
    month = month_zero + 1
    return today.replace(
        year=year, month=month, day=min(today.day, monthrange(year, month)[1])
    )


def insert_samples(connection):
    today = clock.today()
    org_names = [
        ("Northstar Analytics", "Technology"),
        ("Cedar & Co", "Retail"),
        ("Atlas Health", "Healthcare"),
        ("Harbor Logistics", "Logistics"),
        ("Brightline Studio", "Design"),
        ("Willow Foods", "Food"),
        ("Meridian Works", "Manufacturing"),
        ("Bluewater Energy", "Energy"),
    ]
    people = []
    orgs = []
    for i, (name, industry) in enumerate(org_names):
        org = create_organization(
            connection,
            OrganizationCreate(
                name=name,
                industry=industry,
                website=f"https://example.com/{i}",
                notes="Sample account",
            ),
        )
        person = create_contact(
            connection,
            ContactCreate(
                name=f"{['Avery', 'Morgan', 'Jordan', 'Taylor', 'Riley', 'Cameron', 'Casey', 'Drew'][i]} Parker",
                organization_id=org["id"],
                status=("lead", "qualified", "customer")[i % 3],
                email=f"contact{i}@example.com",
            ),
        )
        orgs.append(org)
        people.append(person)
    created_deals = []
    for i, stage in enumerate(
        (
            "new",
            "qualified",
            "proposal",
            "negotiation",
            "won",
            "lost",
            "new",
            "proposal",
        )
    ):
        deal = create_deal(
            connection,
            DealCreate(
                name=f"{org_names[i][0]} project",
                organization_id=orgs[i]["id"],
                main_contact_id=people[i]["id"],
                stage=cast(Stage, stage),
                value_cents=(i + 2) * 125000,
                expected_close_date=today
                + timedelta(days=(-5 if i in (0, 2) else 10 + i * 4)),
            ),
        )
        created_deals.append(deal)
    for months_ago in range(6):
        deal = create_deal(
            connection,
            DealCreate(
                name=f"Completed engagement {months_ago + 1}",
                organization_id=orgs[months_ago]["id"],
                main_contact_id=people[months_ago]["id"],
                stage="won",
                value_cents=(months_ago + 2) * 225000,
                expected_close_date=month_date(today, months_ago),
            ),
        )
        connection.execute(
            deals.update()
            .where(deals.c.id == deal["id"])
            .values(actual_close_date=month_date(today, months_ago))
        )
        created_deals.append(deal)
    for months_ago in (1, 3, 5):
        deal = create_deal(
            connection,
            DealCreate(
                name=f"Past opportunity {months_ago}",
                organization_id=orgs[months_ago]["id"],
                main_contact_id=people[months_ago]["id"],
                stage="lost",
                value_cents=(months_ago + 2) * 175000,
                expected_close_date=month_date(today, months_ago),
            ),
        )
        connection.execute(
            deals.update()
            .where(deals.c.id == deal["id"])
            .values(actual_close_date=month_date(today, months_ago))
        )
    for i, days in enumerate((-5, -1, 0, 3, 7, 15, 1, -2)):
        activity = create_activity(
            connection,
            ActivityCreate(
                type=("note", "call", "email")[i % 3],
                contact_id=people[i]["id"] if i % 2 == 0 else None,
                deal_id=created_deals[i]["id"] if i % 2 else None,
                description=f"Follow up on {org_names[i][0]}",
                occurred_at=clock.now() - timedelta(days=i),
                follow_up_date=today + timedelta(days=days),
                done=(i == 6),
            ),
        )
        if i == 7:
            archive(connection, "activities", activity["id"])
    archive(connection, "deals", created_deals[10]["id"])
    archive(connection, "contacts", people[7]["id"])
    archive(connection, "organizations", orgs[7]["id"])
