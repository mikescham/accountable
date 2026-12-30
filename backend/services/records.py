"""Transactional record operations. Call within an engine.begin() block."""

from uuid import uuid4
from datetime import UTC

from sqlalchemy import func, select
from backend import clock
from backend.errors import DomainError
from backend.schema import activities, contacts, deals, organizations, stage_events
from backend.schemas import (
    ActivityCreate,
    ContactCreate,
    DealCreate,
    OrganizationCreate,
)

STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
DEFAULT_PROBABILITY = dict(zip(STAGES, (10, 25, 50, 75, 100, 0), strict=True))
CLOSED = {"won", "lost"}
TABLES = {
    "organizations": organizations,
    "contacts": contacts,
    "deals": deals,
    "activities": activities,
}


def _id():
    return uuid4().hex


def _record(connection, table, ident):
    row = (
        connection.execute(select(table).where(table.c.id == ident)).mappings().first()
    )
    if row is None:
        raise DomainError("not_found", "Record not found", status=404)
    return dict(row)


def _active(connection, table, ident, field):
    try:
        row = _record(connection, table, ident)
    except DomainError as exc:
        if exc.status == 404:
            raise DomainError(
                "not_found",
                "Linked record not found",
                status=404,
                fields={field: "Record not found"},
            ) from exc
        raise
    if row["archived_at"] is not None:
        raise DomainError(
            "archived_link",
            "Select an active record",
            status=409,
            fields={field: "Select an active record"},
        )
    return row


def _insert(connection, table, values):
    now = clock.now()
    values = dict(values, id=_id(), created_at=now, updated_at=now, archived_at=None)
    connection.execute(table.insert().values(**values))
    return _record(connection, table, values["id"])


def _append_position(connection, stage):
    maximum = connection.execute(
        select(func.max(deals.c.position)).where(
            deals.c.stage == stage, deals.c.archived_at.is_(None)
        )
    ).scalar()
    return 0 if maximum is None else maximum + 1


def create_organization(connection, data: OrganizationCreate):
    return _insert(connection, organizations, data.model_dump())


def create_contact(connection, data: ContactCreate):
    _active(connection, organizations, data.organization_id, "organization_id")
    return _insert(connection, contacts, data.model_dump())


def create_deal(connection, data: DealCreate):
    _active(connection, organizations, data.organization_id, "organization_id")
    contact = _active(connection, contacts, data.main_contact_id, "main_contact_id")
    if contact["organization_id"] != data.organization_id:
        raise DomainError(
            "invalid_link",
            "Main contact must belong to the organization",
            fields={"main_contact_id": "Choose a contact at this organization"},
        )
    values = data.model_dump()
    values["probability"] = (
        DEFAULT_PROBABILITY[data.stage]
        if data.probability is None
        else data.probability
    )
    values["actual_close_date"] = clock.today() if data.stage in CLOSED else None
    values["position"] = _append_position(connection, data.stage)
    return _insert(connection, deals, values)


def create_activity(connection, data: ActivityCreate):
    table, ident, field = (
        (contacts, data.contact_id, "contact_id")
        if data.contact_id
        else (deals, data.deal_id, "deal_id")
    )
    _active(connection, table, ident, field)
    values = data.model_dump()
    values["occurred_at"] = data.occurred_at.astimezone(UTC)
    return _insert(connection, activities, values)


def change_stage(connection, ident, stage, position=None):
    if stage not in STAGES:
        raise DomainError(
            "invalid_stage", "Select a valid stage", fields={"stage": "Invalid stage"}
        )
    if position is not None and (
        isinstance(position, bool) or not isinstance(position, int) or position < 0
    ):
        raise DomainError(
            "invalid_position",
            "Position must be a nonnegative integer",
            fields={"position": "Invalid position"},
        )
    deal = _active(connection, deals, ident, "deal_id")
    source = deal["stage"]
    source_cards = list(
        connection.execute(
            select(deals.c.id)
            .where(
                deals.c.stage == source,
                deals.c.archived_at.is_(None),
                deals.c.id != ident,
            )
            .order_by(deals.c.position, deals.c.id)
        ).scalars()
    )
    destination = (
        source_cards
        if source == stage
        else list(
            connection.execute(
                select(deals.c.id)
                .where(deals.c.stage == stage, deals.c.archived_at.is_(None))
                .order_by(deals.c.position, deals.c.id)
            ).scalars()
        )
    )
    destination.insert(
        len(destination) if position is None else min(position, len(destination)), ident
    )
    now = clock.now()
    if source != stage:
        connection.execute(
            deals.update()
            .where(deals.c.id == ident)
            .values(
                stage=stage,
                probability=DEFAULT_PROBABILITY[stage],
                actual_close_date=clock.today() if stage in CLOSED else None,
                updated_at=now,
            )
        )
        connection.execute(
            stage_events.insert().values(
                id=_id(),
                deal_id=ident,
                main_contact_id=deal["main_contact_id"],
                previous_stage=source,
                new_stage=stage,
                occurred_at=now,
            )
        )
        for index, card in enumerate(source_cards):
            connection.execute(
                deals.update().where(deals.c.id == card).values(position=index)
            )
    for index, card in enumerate(destination):
        values = {"position": index}
        if card == ident and (source != stage or index != deal["position"]):
            values["updated_at"] = now
        connection.execute(deals.update().where(deals.c.id == card).values(**values))
    return _record(connection, deals, ident)


def archive(connection, kind, ident):
    table = TABLES[kind]
    record = _record(connection, table, ident)
    if record["archived_at"] is not None:
        raise DomainError("already_archived", "Record is already archived", status=409)
    now = clock.now()
    connection.execute(
        table.update()
        .where(table.c.id == ident)
        .values(archived_at=now, updated_at=now)
    )
    return _record(connection, table, ident)


def restore(connection, kind, ident):
    table = TABLES[kind]
    record = _record(connection, table, ident)
    if record["archived_at"] is None:
        raise DomainError("not_archived", "Record is not archived", status=409)
    values = {"archived_at": None, "updated_at": clock.now()}
    if table is deals:
        values["position"] = _append_position(connection, record["stage"])
    connection.execute(table.update().where(table.c.id == ident).values(**values))
    return _record(connection, table, ident)


def update_record(connection, kind, ident, data):
    table = TABLES[kind]
    original = _record(connection, table, ident)
    if original["archived_at"] is not None:
        raise DomainError(
            "archived_record", "Restore this record before editing", status=409
        )
    changes = data.model_dump(exclude_unset=True)
    if kind == "activities" and "occurred_at" in changes:
        changes["occurred_at"] = changes["occurred_at"].astimezone(UTC)
    if kind in ("contacts", "deals") and "organization_id" in changes:
        if changes["organization_id"] != original["organization_id"]:
            raise DomainError(
                "fixed_organization",
                "Organization cannot be changed",
                fields={"organization_id": "Organization cannot be changed"},
            )
        changes.pop("organization_id")
    if (
        kind == "deals"
        and "main_contact_id" in changes
        and changes["main_contact_id"] != original["main_contact_id"]
    ):
        contact = _active(
            connection, contacts, changes["main_contact_id"], "main_contact_id"
        )
        if contact["organization_id"] != original["organization_id"]:
            raise DomainError(
                "invalid_link",
                "Main contact must belong to the organization",
                fields={"main_contact_id": "Choose a contact at this organization"},
            )
    if kind == "activities" and ("contact_id" in changes or "deal_id" in changes):
        contact_id = changes.get("contact_id", original["contact_id"])
        deal_id = changes.get("deal_id", original["deal_id"])
        if (contact_id is None) == (deal_id is None):
            raise DomainError(
                "invalid_subject",
                "Exactly one contact or deal is required",
                fields={"subject": "Select one contact or deal"},
            )
        if (contact_id, deal_id) != (original["contact_id"], original["deal_id"]):
            _active(
                connection,
                contacts if contact_id else deals,
                contact_id or deal_id,
                "subject",
            )
    target_stage = changes.pop("stage", None) if kind == "deals" else None
    if target_stage is not None and target_stage != original["stage"]:
        changes.pop("probability", None)
    if changes:
        connection.execute(
            table.update()
            .where(table.c.id == ident)
            .values(**changes, updated_at=clock.now())
        )
    if target_stage is not None and target_stage != original["stage"]:
        return change_stage(connection, ident, target_stage)
    return _record(connection, table, ident)
