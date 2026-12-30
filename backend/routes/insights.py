"""Pipeline, timelines and dashboard derived from the same stored records."""

from datetime import timedelta
from typing import Annotated, Literal, TypedDict

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from backend import clock
from backend.db import write_transaction
from backend.errors import DomainError
from backend.money import expected_revenue
from backend.routes.records import json_value
from backend.schema import activities, contacts, deals, organizations, stage_events
from backend.services.records import CLOSED, STAGES, _record, change_stage

router = APIRouter(prefix="/api")


class Move(BaseModel):
    model_config = ConfigDict(extra="forbid")
    stage: Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
    position: Annotated[int, Field(strict=True, ge=0)]


class StageMetrics(TypedDict):
    stage: str
    deals: list[dict[str, object]]
    count: int
    value_cents: int
    expected_cents: int | None


def board(connection):
    rows = [
        dict(row)
        for row in connection.execute(
            select(
                deals,
                organizations.c.name.label("organization_name"),
                organizations.c.archived_at.label("organization_archived_at"),
            )
            .join(organizations, deals.c.organization_id == organizations.c.id)
            .where(deals.c.archived_at.is_(None))
            .order_by(deals.c.position, deals.c.id)
        ).mappings()
    ]
    today = clock.today()
    columns: list[StageMetrics] = []
    for stage in STAGES:
        cards = [
            row | {"late": stage not in CLOSED and row["expected_close_date"] < today}
            for row in rows
            if row["stage"] == stage
        ]
        columns.append(
            {
                "stage": stage,
                "deals": cards,
                "count": len(cards),
                "value_cents": sum(row["value_cents"] for row in cards),
                "expected_cents": sum(
                    expected_revenue(row["value_cents"], row["probability"])
                    for row in cards
                )
                if stage not in CLOSED
                else None,
            }
        )
    return {
        "columns": columns,
        "open_count": sum(c["count"] for c in columns[:4]),
        "open_value_cents": sum(c["value_cents"] for c in columns[:4]),
        "open_expected_cents": sum(
            c["expected_cents"] for c in columns[:4] if c["expected_cents"] is not None
        ),
    }


@router.get("/pipeline")
def get_pipeline(request: Request):
    with request.app.state.engine.connect() as connection:
        return json_value(board(connection))


@router.post("/deals/{ident}/move")
def move_deal(ident: str, body: Move, request: Request):
    with write_transaction(request.app.state.engine) as connection:
        changed = change_stage(connection, ident, body.stage, body.position)
        return json_value({"deal": changed, "pipeline": board(connection)})


def timeline_items(connection, kind, ident, archive_filter="active"):
    table = contacts if kind == "contacts" else deals
    _record(connection, table, ident)
    subject_field = (
        activities.c.contact_id if kind == "contacts" else activities.c.deal_id
    )
    if archive_filter not in ("active", "archived"):
        raise DomainError(
            "invalid_query",
            "Invalid archive filter",
            fields={"archive": "Use active or archived"},
        )
    entries = [
        dict(row) | {"entry_type": "activity"}
        for row in connection.execute(
            select(activities).where(
                subject_field == ident,
                activities.c.archived_at.is_(None)
                if archive_filter == "active"
                else activities.c.archived_at.is_not(None),
            )
        ).mappings()
    ]
    if archive_filter == "active":
        field = (
            stage_events.c.main_contact_id
            if kind == "contacts"
            else stage_events.c.deal_id
        )
        entries.extend(
            dict(row) | {"entry_type": "stage_event"}
            for row in connection.execute(
                select(stage_events, deals.c.name.label("deal_name"))
                .join(deals, stage_events.c.deal_id == deals.c.id)
                .where(field == ident)
            ).mappings()
        )
    entries.sort(key=lambda row: (row["occurred_at"], row["id"]), reverse=True)
    return entries


@router.get("/contacts/{ident}/timeline")
def contact_timeline(ident: str, request: Request, archive: str = "active"):
    with request.app.state.engine.connect() as connection:
        return json_value(
            {"items": timeline_items(connection, "contacts", ident, archive)}
        )


@router.get("/deals/{ident}/timeline")
def deal_timeline(ident: str, request: Request, archive: str = "active"):
    with request.app.state.engine.connect() as connection:
        return json_value(
            {"items": timeline_items(connection, "deals", ident, archive)}
        )


def months(today):
    result = []
    for ago in range(5, -1, -1):
        year, month = divmod(today.year * 12 + today.month - 1 - ago, 12)
        result.append(f"{year:04d}-{month + 1:02d}")
    return result


@router.get("/dashboard")
def dashboard(request: Request):
    with request.app.state.engine.connect() as connection:
        current = board(connection)
        today = clock.today()
        win_buckets = {
            month: {"month": month, "count": 0, "value_cents": 0}
            for month in months(today)
        }
        for row in connection.execute(
            select(deals.c.actual_close_date, deals.c.value_cents).where(
                deals.c.stage == "won"
            )
        ).mappings():
            key = row["actual_close_date"].strftime("%Y-%m")
            if key in win_buckets:
                win_buckets[key]["count"] += 1
                win_buckets[key]["value_cents"] += row["value_cents"]
        contact_by_id = {
            r["id"]: dict(r) for r in connection.execute(select(contacts)).mappings()
        }
        deal_by_id = {
            r["id"]: dict(r) for r in connection.execute(select(deals)).mappings()
        }
        events = [
            dict(r)
            | {
                "entry_type": "stage_event",
                "subject_type": "deal",
                "subject_id": r["deal_id"],
            }
            for r in connection.execute(select(stage_events)).mappings()
        ]
        task_groups = {"overdue": [], "upcoming": []}
        for r in connection.execute(
            select(activities).where(activities.c.archived_at.is_(None))
        ).mappings():
            item = dict(r)
            kind = "contact" if item["contact_id"] else "deal"
            subject = (
                contact_by_id.get(item["contact_id"])
                if kind == "contact"
                else deal_by_id.get(item["deal_id"])
            )
            if subject is None:
                raise RuntimeError("Activity subject is missing")
            item.update(
                entry_type="activity",
                subject_type=kind,
                subject_id=subject["id"],
                subject_name=subject["name"],
                subject_archived=subject["archived_at"] is not None,
            )
            events.append(item)
            follow_up = item["follow_up_date"]
            if follow_up and not item["done"]:
                if follow_up < today:
                    task_groups["overdue"].append(item)
                elif follow_up <= today + timedelta(days=7):
                    task_groups["upcoming"].append(item)
        for items in task_groups.values():
            items.sort(key=lambda item: (item["follow_up_date"], item["id"]))
        events.sort(key=lambda item: (item["occurred_at"], item["id"]), reverse=True)
        for event in events:
            if event["entry_type"] == "stage_event":
                subject = deal_by_id[event["deal_id"]]
                event.update(
                    subject_name=subject["name"],
                    subject_archived=subject["archived_at"] is not None,
                )
        return json_value(
            {
                "open_value_cents": current["open_value_cents"],
                "expected_cents": current["open_expected_cents"],
                "open_count": current["open_count"],
                "overdue_count": len(task_groups["overdue"]),
                "won_months": list(win_buckets.values()),
                "funnel": [
                    {"stage": c["stage"], "value_cents": c["value_cents"]}
                    for c in current["columns"][:4]
                ],
                "recent_activity": events[:30],
                **task_groups,
            }
        )
