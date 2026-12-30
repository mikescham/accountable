"""Record endpoints and bounded server-side list queries."""

from datetime import UTC, datetime

from fastapi import APIRouter, Request
from sqlalchemy import func, or_, select
from backend import clock
from backend.db import write_transaction
from backend.errors import DomainError
from backend.schema import contacts, deals, organizations
from backend.schemas import (
    ActivityCreate,
    ActivityPatch,
    ContactCreate,
    ContactPatch,
    DealCreate,
    DealPatch,
    OrganizationCreate,
    OrganizationPatch,
)
from backend.services.records import (
    TABLES,
    _record,
    archive,
    create_activity,
    create_contact,
    create_deal,
    create_organization,
    restore,
    update_record,
)

router = APIRouter(prefix="/api")


def json_value(value):
    if isinstance(value, datetime):
        return (
            (
                value.replace(tzinfo=UTC)
                if value.tzinfo is None
                else value.astimezone(UTC)
            )
            .isoformat()
            .replace("+00:00", "Z")
        )
    if isinstance(value, dict):
        return {k: json_value(v) for k, v in value.items()}
    if isinstance(value, (tuple, list)):
        return [json_value(v) for v in value]
    return value


def _query_columns(query, kind, table, sorts, search_columns):
    if kind == "organizations":
        contact_count = (
            select(func.count())
            .select_from(contacts)
            .where(
                contacts.c.organization_id == table.c.id,
                contacts.c.archived_at.is_(None),
            )
            .scalar_subquery()
        )
        deal_count = (
            select(func.count())
            .select_from(deals)
            .where(deals.c.organization_id == table.c.id, deals.c.archived_at.is_(None))
            .scalar_subquery()
        )
        query = query.add_columns(
            contact_count.label("contact_count"), deal_count.label("deal_count")
        )
        sorts.update(contact_count=contact_count, deal_count=deal_count)
        search_columns = [
            table.c.name,
            table.c.industry,
            table.c.website,
            table.c.notes,
        ]
    elif kind == "contacts":
        query = query.join(
            organizations, table.c.organization_id == organizations.c.id
        ).add_columns(
            organizations.c.name.label("organization_name"),
            organizations.c.archived_at.label("organization_archived_at"),
        )
        sorts["organization"] = sorts["organization_name"] = organizations.c.name
        search_columns = [
            table.c.name,
            table.c.email,
            table.c.phone,
            table.c.job_title,
            organizations.c.name,
        ]
    elif kind == "deals":
        query = (
            query.join(organizations, table.c.organization_id == organizations.c.id)
            .join(contacts, table.c.main_contact_id == contacts.c.id)
            .add_columns(
                organizations.c.name.label("organization_name"),
                organizations.c.archived_at.label("organization_archived_at"),
                contacts.c.name.label("main_contact_name"),
                contacts.c.archived_at.label("main_contact_archived_at"),
            )
        )
        sorts.update(
            organization=organizations.c.name,
            organization_name=organizations.c.name,
            main_contact=contacts.c.name,
            main_contact_name=contacts.c.name,
        )
        search_columns = [table.c.name, organizations.c.name, contacts.c.name]
    else:
        search_columns = [table.c.description, table.c.type]
    return query, sorts, search_columns


def _apply_filters(query, kind, params, table, extras, search_columns):
    archive_filter = params.get("archive", "active")
    if archive_filter not in ("active", "archived"):
        raise DomainError(
            "invalid_query",
            "Invalid archive filter",
            fields={"archive": "Use active or archived"},
        )
    query = query.where(
        table.c.archived_at.is_(None)
        if archive_filter == "active"
        else table.c.archived_at.is_not(None)
    )
    if params.get("q"):
        needle = params["q"].strip().lower()
        query = query.where(
            or_(
                *(
                    func.lower(func.coalesce(col, "")).contains(needle, autoescape=True)
                    for col in search_columns
                )
            )
        )
    for field in extras - {"subject_type", "subject_id"}:
        if params.get(field):
            if field == "status" and params[field] not in (
                "lead",
                "qualified",
                "customer",
            ):
                raise DomainError(
                    "invalid_query",
                    "Invalid status",
                    fields={"status": "Invalid status"},
                )
            if field == "stage" and params[field] not in (
                "new",
                "qualified",
                "proposal",
                "negotiation",
                "won",
                "lost",
            ):
                raise DomainError(
                    "invalid_query", "Invalid stage", fields={"stage": "Invalid stage"}
                )
            query = query.where(table.c[field] == params[field])
    if kind == "activities":
        subject_type, subject_id = params.get("subject_type"), params.get("subject_id")
        if subject_type and subject_type not in ("contact", "deal"):
            raise DomainError(
                "invalid_query",
                "Invalid subject type",
                fields={"subject_type": "Invalid subject type"},
            )
        if subject_type:
            column = (
                table.c.contact_id if subject_type == "contact" else table.c.deal_id
            )
            query = query.where(
                column == subject_id if subject_id else column.is_not(None)
            )
        elif subject_id:
            query = query.where(
                or_(table.c.contact_id == subject_id, table.c.deal_id == subject_id)
            )
    return query


def list_records(connection, kind, params):
    table = TABLES[kind]
    allowed = {"q", "sort", "direction", "page", "page_size", "archive"}
    extras = {
        "contacts": {"status", "organization_id"},
        "deals": {"stage", "organization_id", "main_contact_id"},
        "activities": {"subject_type", "subject_id"},
    }.get(kind, set())
    unknown = set(params) - allowed - extras
    if unknown:
        raise DomainError(
            "invalid_query",
            "Unsupported query parameter",
            fields={key: "Unsupported parameter" for key in unknown},
        )
    query = select(table)
    sorts = {c.name: c for c in table.c if c.name not in {"archived_at"}}
    query, sorts, search_columns = _query_columns(query, kind, table, sorts, [])
    query = _apply_filters(query, kind, params, table, extras, search_columns)
    default_sort = "occurred_at" if kind == "activities" else "name"
    sort_name, direction = (
        params.get("sort", default_sort),
        params.get("direction", "asc"),
    )
    if sort_name not in sorts or direction not in ("asc", "desc"):
        raise DomainError(
            "invalid_query",
            "Invalid sort or direction",
            fields={"sort" if sort_name not in sorts else "direction": "Invalid value"},
        )
    try:
        page, size = int(params.get("page", 1)), int(params.get("page_size", 25))
        if page < 1 or not 1 <= size <= 100:
            raise ValueError()
    except ValueError:
        raise DomainError(
            "invalid_query",
            "Invalid pagination",
            fields={"page": "Page must be positive and page_size must be 1–100"},
        )
    total = connection.execute(
        select(func.count()).select_from(query.order_by(None).subquery())
    ).scalar_one()
    order = sorts[sort_name].asc() if direction == "asc" else sorts[sort_name].desc()
    rows = [
        dict(row)
        for row in connection.execute(
            query.order_by(order, table.c.id.asc())
            .limit(size)
            .offset((page - 1) * size)
        ).mappings()
    ]
    if kind == "deals":
        for row in rows:
            row["late"] = (
                row["archived_at"] is None
                and row["stage"] not in ("won", "lost")
                and row["expected_close_date"] < clock.today()
            )
    return {"items": json_value(rows), "total": total, "page": page, "page_size": size}


def register(kind, create_model, patch_model, creator):
    path = "/" + kind

    def collection(request: Request):
        with request.app.state.engine.connect() as connection:
            return list_records(connection, kind, request.query_params)

    def detail(ident: str, request: Request):
        with request.app.state.engine.connect() as connection:
            item = _record(connection, TABLES[kind], ident)
            if kind == "organizations":
                item["contacts"] = [
                    dict(row)
                    for row in connection.execute(
                        select(contacts)
                        .where(contacts.c.organization_id == ident)
                        .order_by(contacts.c.name, contacts.c.id)
                    ).mappings()
                ]
                item["deals"] = [
                    dict(row)
                    for row in connection.execute(
                        select(deals)
                        .where(deals.c.organization_id == ident)
                        .order_by(deals.c.name, deals.c.id)
                    ).mappings()
                ]
            elif kind == "contacts":
                item["organization"] = _record(
                    connection, organizations, item["organization_id"]
                )
                item["deals"] = [
                    dict(row)
                    for row in connection.execute(
                        select(deals)
                        .where(deals.c.main_contact_id == ident)
                        .order_by(deals.c.name, deals.c.id)
                    ).mappings()
                ]
            elif kind == "deals":
                item["organization"] = _record(
                    connection, organizations, item["organization_id"]
                )
                item["main_contact"] = _record(
                    connection, contacts, item["main_contact_id"]
                )
            return json_value(item)

    def create(body: create_model, request: Request):
        with write_transaction(request.app.state.engine) as connection:
            return json_value(creator(connection, body))

    def patch(ident: str, body: patch_model, request: Request):
        with write_transaction(request.app.state.engine) as connection:
            return json_value(update_record(connection, kind, ident, body))

    def do_archive(ident: str, request: Request):
        with write_transaction(request.app.state.engine) as connection:
            return json_value(archive(connection, kind, ident))

    def do_restore(ident: str, request: Request):
        with write_transaction(request.app.state.engine) as connection:
            return json_value(restore(connection, kind, ident))

    for suffix, endpoint, methods, code in [
        ("", collection, ["GET"], 200),
        ("", create, ["POST"], 201),
        ("/{ident}", detail, ["GET"], 200),
        ("/{ident}", patch, ["PATCH"], 200),
        ("/{ident}/archive", do_archive, ["POST"], 200),
        ("/{ident}/restore", do_restore, ["POST"], 200),
    ]:
        router.add_api_route(
            path + suffix,
            endpoint,
            methods=methods,
            status_code=code,
            name=f"{kind}_{endpoint.__name__}",
        )


for args in [
    ("organizations", OrganizationCreate, OrganizationPatch, create_organization),
    ("contacts", ContactCreate, ContactPatch, create_contact),
    ("deals", DealCreate, DealPatch, create_deal),
    ("activities", ActivityCreate, ActivityPatch, create_activity),
]:
    register(*args)
