from sqlalchemy import func, select
import pytest
from backend.schema import activities, app_state, contacts, deals, organizations
from backend.seed import initialize_samples, reset_samples


def test_seed_01_initialization_coverage_and_no_reseed(database):
    with database.begin() as conn:
        conn.execute(app_state.update().values(initialized=False))
    assert initialize_samples(database)
    with database.connect() as conn:
        assert set(conn.execute(select(deals.c.stage)).scalars()) == {
            "new",
            "qualified",
            "proposal",
            "negotiation",
            "won",
            "lost",
        }
        assert set(conn.execute(select(contacts.c.status)).scalars()) == {
            "lead",
            "qualified",
            "customer",
        }
        assert len(set(conn.execute(select(organizations.c.industry)).scalars())) >= 3
        assert (
            len(
                {
                    d.strftime("%Y-%m")
                    for d in conn.execute(
                        select(deals.c.actual_close_date).where(deals.c.stage == "won")
                    ).scalars()
                }
            )
            == 6
        )
        assert (
            len(
                {
                    d.strftime("%Y-%m")
                    for d in conn.execute(
                        select(deals.c.actual_close_date).where(deals.c.stage == "lost")
                    ).scalars()
                }
            )
            >= 3
        )
        assert (
            conn.execute(select(func.count()).select_from(activities)).scalar_one() >= 8
        )
    assert initialize_samples(database) is False


def test_mig_03_failed_reset_is_atomic(database, monkeypatch):
    with database.begin() as conn:
        conn.execute(app_state.update().values(initialized=False))
    initialize_samples(database)
    with database.connect() as conn:
        ids = (
            conn.execute(select(organizations.c.id).order_by(organizations.c.id))
            .scalars()
            .all()
        )

    def fail(connection):
        raise RuntimeError("injected seed error")

    monkeypatch.setattr("backend.seed.insert_samples", fail)
    with pytest.raises(RuntimeError, match="injected"):
        reset_samples(database)
    with database.connect() as conn:
        assert (
            conn.execute(select(organizations.c.id).order_by(organizations.c.id))
            .scalars()
            .all()
            == ids
        )
        assert conn.execute(select(app_state.c.initialized)).scalar_one()


def test_mig_03_failed_initialization_can_retry(database, monkeypatch):
    with database.begin() as conn:
        conn.execute(app_state.update().values(initialized=False))
    import backend.seed as seed

    insert = seed.insert_samples

    def fail(connection):
        insert(connection)
        raise RuntimeError("interrupted")

    monkeypatch.setattr(seed, "insert_samples", fail)
    with pytest.raises(RuntimeError):
        initialize_samples(database)
    monkeypatch.setattr(seed, "insert_samples", insert)
    assert initialize_samples(database)
    with database.connect() as conn:
        assert (
            conn.execute(select(func.count()).select_from(organizations)).scalar_one()
            == 8
        )


def test_env_02_seed_command_resets_only_explicit_database(tmp_path, monkeypatch):
    import os
    import subprocess
    from backend.runtime import application_database

    path = tmp_path / "reset.sqlite3"
    monkeypatch.setenv("ACCOUNTABLE_TEST_MODE", "1")
    monkeypatch.setenv("ACCOUNTABLE_DATABASE_PATH", str(path))
    monkeypatch.setenv("ACCOUNTABLE_TEST_NOW", "2026-06-12T12:00:00Z")
    with application_database() as engine:
        with engine.begin() as conn:
            conn.execute(organizations.update().values(name="User change"))
    result = subprocess.run(
        ["node", "scripts/seed.mjs"],
        env=os.environ.copy(),
        capture_output=True,
        text=True,
        timeout=30,
    )
    assert result.returncode == 0, result.stderr
    with application_database() as engine, engine.connect() as conn:
        assert (
            conn.execute(
                select(func.count())
                .select_from(organizations)
                .where(organizations.c.name == "User change")
            ).scalar_one()
            == 0
        )
        assert (
            conn.execute(select(func.count()).select_from(organizations)).scalar_one()
            == 8
        )
