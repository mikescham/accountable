"""initial schema

Revision ID: 71e8e32999d3
Revises:
"""

from alembic import op
import sqlalchemy as sa


revision = "71e8e32999d3"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    # Reviewed initial schema: preserve this revision once used.
    op.create_table(
        "organizations",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("website", sa.String(), nullable=True),
        sa.Column("industry", sa.String(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("organizations", schema=None) as batch_op:
        batch_op.create_index(
            "ix_organizations_archive_name", ["archived_at", "name"], unique=False
        )

    op.create_table(
        "contacts",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("organization_id", sa.String(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("email", sa.String(), nullable=True),
        sa.Column("phone", sa.String(), nullable=True),
        sa.Column("job_title", sa.String(), nullable=True),
        sa.CheckConstraint(
            "status IN ('lead', 'qualified', 'customer')", name="ck_contact_status"
        ),
        sa.ForeignKeyConstraint(
            ["organization_id"],
            ["organizations.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("id", "organization_id", name="uq_contact_id_organization"),
    )
    with op.batch_alter_table("contacts", schema=None) as batch_op:
        batch_op.create_index(
            "ix_contacts_archive_name", ["archived_at", "name"], unique=False
        )
        batch_op.create_index(
            "ix_contacts_organization", ["organization_id"], unique=False
        )

    op.create_table(
        "deals",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("organization_id", sa.String(), nullable=False),
        sa.Column("main_contact_id", sa.String(), nullable=False),
        sa.Column("stage", sa.String(), nullable=False),
        sa.Column("value_cents", sa.Integer(), nullable=False),
        sa.Column("probability", sa.Integer(), nullable=False),
        sa.Column("expected_close_date", sa.Date(), nullable=False),
        sa.Column("actual_close_date", sa.Date(), nullable=True),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.CheckConstraint(
            "(stage IN ('won', 'lost') AND actual_close_date IS NOT NULL) OR (stage NOT IN ('won', 'lost') AND actual_close_date IS NULL)",
            name="ck_deal_close_date",
        ),
        sa.CheckConstraint(
            "stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')",
            name="ck_deal_stage",
        ),
        sa.CheckConstraint("position >= 0", name="ck_deal_position"),
        sa.CheckConstraint("probability BETWEEN 0 AND 100", name="ck_deal_probability"),
        sa.CheckConstraint("value_cents >= 0", name="ck_deal_value"),
        sa.ForeignKeyConstraint(
            ["main_contact_id", "organization_id"],
            ["contacts.id", "contacts.organization_id"],
            name="fk_deal_contact_organization",
        ),
        sa.ForeignKeyConstraint(
            ["organization_id"],
            ["organizations.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("deals", schema=None) as batch_op:
        batch_op.create_index(
            "ix_deals_archive_stage_position",
            ["archived_at", "stage", "position"],
            unique=False,
        )
        batch_op.create_index(
            "ix_deals_main_contact", ["main_contact_id"], unique=False
        )
        batch_op.create_index(
            "ix_deals_organization", ["organization_id"], unique=False
        )

    op.create_table(
        "activities",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("type", sa.String(), nullable=False),
        sa.Column("contact_id", sa.String(), nullable=True),
        sa.Column("deal_id", sa.String(), nullable=True),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("follow_up_date", sa.Date(), nullable=True),
        sa.Column("done", sa.Boolean(), server_default="0", nullable=False),
        sa.CheckConstraint(
            "type IN ('note', 'call', 'email')", name="ck_activity_type"
        ),
        sa.CheckConstraint(
            "(contact_id IS NOT NULL AND deal_id IS NULL) OR (contact_id IS NULL AND deal_id IS NOT NULL)",
            name="ck_activity_subject",
        ),
        sa.CheckConstraint("done IN (0, 1)", name="ck_activity_done"),
        sa.ForeignKeyConstraint(
            ["contact_id"],
            ["contacts.id"],
        ),
        sa.ForeignKeyConstraint(
            ["deal_id"],
            ["deals.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("activities", schema=None) as batch_op:
        batch_op.create_index(
            "ix_activities_contact_occurred",
            ["contact_id", "occurred_at"],
            unique=False,
        )
        batch_op.create_index(
            "ix_activities_deal_occurred", ["deal_id", "occurred_at"], unique=False
        )
        batch_op.create_index(
            "ix_activities_follow_up",
            ["archived_at", "done", "follow_up_date"],
            unique=False,
        )

    op.create_table(
        "stage_events",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("deal_id", sa.String(), nullable=False),
        sa.Column("main_contact_id", sa.String(), nullable=False),
        sa.Column("previous_stage", sa.String(), nullable=False),
        sa.Column("new_stage", sa.String(), nullable=False),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "new_stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')",
            name="ck_event_new_stage",
        ),
        sa.CheckConstraint(
            "previous_stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')",
            name="ck_event_previous_stage",
        ),
        sa.CheckConstraint("previous_stage != new_stage", name="ck_event_stage_change"),
        sa.ForeignKeyConstraint(
            ["deal_id"],
            ["deals.id"],
        ),
        sa.ForeignKeyConstraint(
            ["main_contact_id"],
            ["contacts.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("stage_events", schema=None) as batch_op:
        batch_op.create_index(
            "ix_stage_events_contact_occurred",
            ["main_contact_id", "occurred_at"],
            unique=False,
        )
        batch_op.create_index(
            "ix_stage_events_deal_occurred", ["deal_id", "occurred_at"], unique=False
        )


def downgrade():
    raise NotImplementedError(
        "Restore a validated backup with the matching application version"
    )
