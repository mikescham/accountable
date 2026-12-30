"""Current SQLAlchemy Core metadata. Changes require a new Alembic revision."""

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    UniqueConstraint,
)

metadata = MetaData()


def record_columns():
    return [
        Column("id", String, primary_key=True),
        Column("created_at", DateTime(timezone=True), nullable=False),
        Column("updated_at", DateTime(timezone=True), nullable=False),
        Column("archived_at", DateTime(timezone=True)),
    ]


organizations = Table(
    "organizations",
    metadata,
    *record_columns(),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
)
contacts = Table(
    "contacts",
    metadata,
    *record_columns(),
    Column("name", String, nullable=False),
    Column("organization_id", String, ForeignKey("organizations.id"), nullable=False),
    Column("status", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    CheckConstraint(
        "status IN ('lead', 'qualified', 'customer')", name="ck_contact_status"
    ),
    UniqueConstraint("id", "organization_id", name="uq_contact_id_organization"),
)
deals = Table(
    "deals",
    metadata,
    *record_columns(),
    Column("name", String, nullable=False),
    Column("organization_id", String, ForeignKey("organizations.id"), nullable=False),
    Column("main_contact_id", String, nullable=False),
    Column("stage", String, nullable=False),
    Column("value_cents", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("expected_close_date", Date, nullable=False),
    Column("actual_close_date", Date),
    Column("position", Integer, nullable=False),
    ForeignKeyConstraint(
        ["main_contact_id", "organization_id"],
        ["contacts.id", "contacts.organization_id"],
        name="fk_deal_contact_organization",
    ),
    CheckConstraint(
        "stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')",
        name="ck_deal_stage",
    ),
    CheckConstraint("value_cents >= 0", name="ck_deal_value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="ck_deal_probability"),
    CheckConstraint("position >= 0", name="ck_deal_position"),
    CheckConstraint(
        "(stage IN ('won', 'lost') AND actual_close_date IS NOT NULL) OR (stage NOT IN ('won', 'lost') AND actual_close_date IS NULL)",
        name="ck_deal_close_date",
    ),
)
activities = Table(
    "activities",
    metadata,
    *record_columns(),
    Column("type", String, nullable=False),
    Column("contact_id", String, ForeignKey("contacts.id")),
    Column("deal_id", String, ForeignKey("deals.id")),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime(timezone=True), nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, server_default="0"),
    CheckConstraint("type IN ('note', 'call', 'email')", name="ck_activity_type"),
    CheckConstraint(
        "(contact_id IS NOT NULL AND deal_id IS NULL) OR (contact_id IS NULL AND deal_id IS NOT NULL)",
        name="ck_activity_subject",
    ),
    CheckConstraint("done IN (0, 1)", name="ck_activity_done"),
)
stage_events = Table(
    "stage_events",
    metadata,
    Column("id", String, primary_key=True),
    Column("deal_id", String, ForeignKey("deals.id"), nullable=False),
    Column("main_contact_id", String, ForeignKey("contacts.id"), nullable=False),
    Column("previous_stage", String, nullable=False),
    Column("new_stage", String, nullable=False),
    Column("occurred_at", DateTime(timezone=True), nullable=False),
    CheckConstraint(
        "previous_stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')",
        name="ck_event_previous_stage",
    ),
    CheckConstraint(
        "new_stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')",
        name="ck_event_new_stage",
    ),
    CheckConstraint("previous_stage != new_stage", name="ck_event_stage_change"),
)
Index(
    "ix_organizations_archive_name", organizations.c.archived_at, organizations.c.name
)
Index("ix_contacts_archive_name", contacts.c.archived_at, contacts.c.name)
Index("ix_contacts_organization", contacts.c.organization_id)
Index(
    "ix_deals_archive_stage_position",
    deals.c.archived_at,
    deals.c.stage,
    deals.c.position,
)
Index("ix_deals_organization", deals.c.organization_id)
Index("ix_deals_main_contact", deals.c.main_contact_id)
Index(
    "ix_activities_contact_occurred", activities.c.contact_id, activities.c.occurred_at
)
Index("ix_activities_deal_occurred", activities.c.deal_id, activities.c.occurred_at)
Index(
    "ix_activities_follow_up",
    activities.c.archived_at,
    activities.c.done,
    activities.c.follow_up_date,
)
Index(
    "ix_stage_events_deal_occurred", stage_events.c.deal_id, stage_events.c.occurred_at
)
Index(
    "ix_stage_events_contact_occurred",
    stage_events.c.main_contact_id,
    stage_events.c.occurred_at,
)

# A durable initialization marker distinguishes interrupted first-time seeding
# from ordinary restarts and schema upgrades.
app_state = Table(
    "app_state",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("initialized", Boolean, nullable=False, server_default="0"),
    CheckConstraint("id = 1", name="ck_app_state_singleton"),
    CheckConstraint("initialized IN (0, 1)", name="ck_app_state_initialized"),
)
