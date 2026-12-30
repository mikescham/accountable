"""Add recoverable sample-data initialization state.

Revision ID: b2a7fdb87231
Revises: 71e8e32999d3
"""

from alembic import op
import sqlalchemy as sa

revision = "b2a7fdb87231"
down_revision = "71e8e32999d3"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "app_state",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("initialized", sa.Boolean, nullable=False, server_default="0"),
        sa.CheckConstraint("id = 1", name="ck_app_state_singleton"),
        sa.CheckConstraint("initialized IN (0, 1)", name="ck_app_state_initialized"),
    )
    # Existing v1 databases must never be treated as fresh on upgrade.
    state = sa.table(
        "app_state", sa.column("id", sa.Integer), sa.column("initialized", sa.Boolean)
    )
    op.execute(state.insert().values(id=1, initialized=True))


def downgrade():
    raise NotImplementedError(
        "Restore a validated backup with the matching application version"
    )
