"""MIG-01: test the actual initial revision against disposable databases."""

from datetime import date, datetime, UTC

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import inspect
from sqlalchemy.exc import IntegrityError

from backend.db import make_engine
from backend.schema import activities, contacts, deals, metadata, organizations


@pytest.fixture
def migrated_engine(tmp_path):
    engine = make_engine(tmp_path / "migrated.sqlite3")
    config = Config("alembic.ini")
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")
    yield engine
    engine.dispose()


def test_mig_01_schema_matches_metadata_and_has_indexes(migrated_engine):
    with migrated_engine.connect() as connection:
        assert compare_metadata(MigrationContext.configure(connection), metadata) == []
        inspector = inspect(connection)
        assert set(inspector.get_table_names()) == set(metadata.tables) | {
            "alembic_version"
        }
        for name, table in metadata.tables.items():
            assert {index["name"] for index in inspector.get_indexes(name)} == {
                index.name for index in table.indexes
            }
            assert {
                check["name"] for check in inspector.get_check_constraints(name)
            } == {
                check.name
                for check in table.constraints
                if check.__class__.__name__ == "CheckConstraint"
            }


def test_data_06_constraints_and_relationships(migrated_engine):
    stamp = datetime(2026, 1, 1, tzinfo=UTC)
    base = dict(created_at=stamp, updated_at=stamp)
    with migrated_engine.begin() as connection:
        connection.execute(
            organizations.insert(),
            [dict(id="o1", name="One", **base), dict(id="o2", name="Two", **base)],
        )
        connection.execute(
            contacts.insert(),
            dict(id="c1", organization_id="o1", name="Person", status="lead", **base),
        )
    valid = dict(
        id="d1",
        name="Deal",
        organization_id="o1",
        main_contact_id="c1",
        stage="new",
        value_cents=100,
        probability=10,
        expected_close_date=date(2026, 3, 1),
        position=0,
        **base,
    )
    with migrated_engine.begin() as connection:
        connection.execute(deals.insert(), valid)
    for changes in [
        dict(id="d2", organization_id="o2"),
        dict(id="d3", value_cents=-1),
        dict(id="d4", stage="won"),
    ]:
        with pytest.raises(IntegrityError), migrated_engine.begin() as connection:
            connection.execute(deals.insert(), valid | changes)
    for contact_id, deal_id in [(None, None), ("c1", "d1")]:
        with pytest.raises(IntegrityError), migrated_engine.begin() as connection:
            connection.execute(
                activities.insert(),
                dict(
                    id=f"a{contact_id}",
                    type="note",
                    description="x",
                    occurred_at=stamp,
                    contact_id=contact_id,
                    deal_id=deal_id,
                    **base,
                ),
            )
