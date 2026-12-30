"""MIG-02/MIG-04: upgrades on an isolated test-only revision chain."""

import json
import shutil
import sqlite3
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from filelock import FileLock
from sqlalchemy import text

from backend.db import make_engine
from backend.migrate import MigrationError, database_lock, migrate_locked
from backend.migration_policy import MigrationDecision


@pytest.fixture
def chain(tmp_path):
    root = tmp_path / "migrations"
    (root / "versions").mkdir(parents=True)
    shutil.copy("backend/migrations/env.py", root / "env.py")
    (root / "versions" / "v1.py").write_text(
        """from alembic import op\nimport sqlalchemy as sa\nrevision = "v1"\ndown_revision = None\nbranch_labels = None\ndepends_on = None\ndef upgrade():\n    op.create_table("sample", sa.Column("id", sa.Integer, primary_key=True), sa.Column("value", sa.String, nullable=False))\n"""
    )
    (root / "versions" / "v2.py").write_text(
        """from alembic import op\nimport sqlalchemy as sa\nrevision = "v2"\ndown_revision = "v1"\nbranch_labels = None\ndepends_on = None\ndef upgrade():\n    op.add_column("sample", sa.Column("extra", sa.String, server_default="preserved", nullable=False))\n"""
    )
    config = Config("alembic.ini")
    config.set_main_option("script_location", str(root))
    return config


def old_database(path, config):
    engine = make_engine(path)
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "v1")
        connection.execute(text("INSERT INTO sample (id, value) VALUES (1, 'keep')"))
    config.attributes.pop("connection", None)
    engine.dispose()


def test_mig_02_populated_upgrade_backup_and_current_noop(tmp_path, chain):
    path = tmp_path / "crm.sqlite3"
    old_database(path, chain)
    with database_lock(path):
        assert (
            migrate_locked(path, config=chain, code_revision="test-revision")
            == MigrationDecision.UPGRADE
        )
        assert (
            migrate_locked(path, config=chain, code_revision="test-revision")
            == MigrationDecision.CURRENT
        )
    with sqlite3.connect(path) as connection:
        assert connection.execute("SELECT id, value, extra FROM sample").fetchall() == [
            (1, "keep", "preserved")
        ]
    manifests = list((tmp_path / ".accountable-backups").glob("*.json"))
    assert len(manifests) == 1
    data = json.loads(manifests[0].read_text())
    assert (
        data["source_revision"],
        data["target_revision"],
        data["code_revision"],
    ) == ("v1", "v2", "test-revision")
    with sqlite3.connect(data["backup_path"]) as backup:
        assert backup.execute("SELECT id, value FROM sample").fetchall() == [
            (1, "keep")
        ]
        assert backup.execute("SELECT version_num FROM alembic_version").fetchone() == (
            "v1",
        )


def test_mig_02_refuses_unversioned_data_unchanged(tmp_path, chain):
    path = tmp_path / "crm.sqlite3"
    with sqlite3.connect(path) as connection:
        connection.execute("CREATE TABLE existing (value TEXT)")
        connection.execute("INSERT INTO existing VALUES ('keep')")
    before = path.read_bytes()
    with database_lock(path), pytest.raises(MigrationError, match="unversioned"):
        migrate_locked(path, config=chain, code_revision="test")
    assert path.read_bytes() == before


def test_mig_04_lock_excludes_other_instances(tmp_path):
    path = tmp_path / "crm.sqlite3"
    with FileLock(str(path) + ".lock"):
        with pytest.raises(MigrationError, match="in use"), database_lock(path):
            pass


def test_mig_04_failure_keeps_backup_and_blocks_retry(tmp_path, chain, monkeypatch):
    path = tmp_path / "crm.sqlite3"
    old_database(path, chain)
    monkeypatch.setattr(
        "backend.migrate.command.upgrade",
        lambda *_: (_ for _ in ()).throw(RuntimeError("injected")),
    )
    with database_lock(path), pytest.raises(MigrationError, match="injected"):
        migrate_locked(path, config=chain, code_revision="test")
    marker = Path(str(path) + ".migration-failed.json")
    record = json.loads(marker.read_text())
    assert Path(record["backup"]).exists()
    assert "injected" in record["error"]
    with database_lock(path), pytest.raises(MigrationError, match="Previous migration"):
        migrate_locked(path, config=chain, code_revision="test")


def test_mig_04_concurrent_wal_write_prevents_upgrade(tmp_path, chain, monkeypatch):
    import backend.migrate as runner

    path = tmp_path / "crm.sqlite3"
    old_database(path, chain)
    with sqlite3.connect(path) as connection:
        connection.execute("PRAGMA journal_mode=WAL")
    original = runner.create_backup

    def backup_then_write(*args, **kwargs):
        result = original(*args, **kwargs)
        with sqlite3.connect(path) as writer:
            writer.execute("UPDATE sample SET value='changed' WHERE id=1")
        return result

    monkeypatch.setattr(runner, "create_backup", backup_then_write)
    with database_lock(path), pytest.raises(MigrationError):
        migrate_locked(path, config=chain, code_revision="test")
    with sqlite3.connect(path) as connection:
        assert connection.execute("SELECT value FROM sample").fetchone() == ("changed",)
        assert connection.execute(
            "SELECT version_num FROM alembic_version"
        ).fetchone() == ("v1",)
    assert Path(str(path) + ".migration-failed.json").exists()


def test_mig_04_backup_failure_prevents_migration(tmp_path, chain, monkeypatch):
    path = tmp_path / "crm.sqlite3"
    old_database(path, chain)
    monkeypatch.setattr(
        "backend.migrate.create_backup",
        lambda *a, **k: (_ for _ in ()).throw(OSError("backup failed")),
    )
    with database_lock(path), pytest.raises(MigrationError, match="backup failed"):
        migrate_locked(path, config=chain, code_revision="test")
    with sqlite3.connect(path) as connection:
        assert connection.execute(
            "SELECT version_num FROM alembic_version"
        ).fetchone() == ("v1",)
        assert connection.execute("SELECT value FROM sample").fetchone() == ("keep",)


def test_mig_02_new_database_can_migrate(tmp_path, chain):
    path = tmp_path / "new.sqlite3"
    with database_lock(path):
        assert (
            migrate_locked(path, config=chain, code_revision="test")
            == MigrationDecision.NEW
        )
    with sqlite3.connect(path) as connection:
        assert connection.execute(
            "SELECT version_num FROM alembic_version"
        ).fetchone() == ("v2",)


def test_mig_02_real_initial_upgrade_preserves_data_and_marks_initialized(tmp_path):
    path = tmp_path / "real.sqlite3"
    config = Config("alembic.ini")
    engine = make_engine(path)
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "71e8e32999d3")
        from backend.schema import organizations
        from datetime import datetime, UTC

        stamp = datetime(2026, 1, 1, tzinfo=UTC)
        connection.execute(
            organizations.insert().values(
                id="org", name="Preserved", created_at=stamp, updated_at=stamp
            )
        )
    engine.dispose()
    config.attributes.pop("connection", None)
    with database_lock(path):
        assert (
            migrate_locked(path, config=config, code_revision="test")
            == MigrationDecision.UPGRADE
        )
    with sqlite3.connect(path) as connection:
        assert connection.execute(
            "SELECT name FROM organizations WHERE id = ?", ("org",)
        ).fetchone() == ("Preserved",)
        assert connection.execute("SELECT initialized FROM app_state").fetchone() == (
            1,
        )
    assert len(list((tmp_path / ".accountable-backups").glob("*.json"))) == 1


def test_mig_03_fresh_schema_requires_initialization(tmp_path):
    path = tmp_path / "new.sqlite3"
    with database_lock(path):
        assert migrate_locked(path, code_revision="test") == MigrationDecision.NEW
        assert migrate_locked(path, code_revision="test") == MigrationDecision.CURRENT
    with sqlite3.connect(path) as connection:
        assert connection.execute("SELECT initialized FROM app_state").fetchone() == (
            0,
        )


def test_mig_04_interrupted_process_leaves_marker_and_valid_backup(tmp_path, chain):
    import subprocess
    import sys

    path = tmp_path / "crm.sqlite3"
    old_database(path, chain)
    script = """import os, sys\nfrom pathlib import Path\nfrom alembic.config import Config\nimport backend.migrate as m\nc = Config("alembic.ini")\nc.set_main_option("script_location", sys.argv[2])\nm.command.upgrade = lambda *_: os._exit(91)\nwith m.database_lock(Path(sys.argv[1])):\n    m.migrate_locked(Path(sys.argv[1]), config=c, code_revision="test")\n"""
    result = subprocess.run(
        [
            sys.executable,
            "-c",
            script,
            str(path),
            chain.get_main_option("script_location"),
        ],
        check=False,
        timeout=10,
    )
    assert result.returncode == 91
    marker = Path(str(path) + ".migration-failed.json")
    record = json.loads(marker.read_text())
    with database_lock(path), pytest.raises(MigrationError, match="Previous migration"):
        migrate_locked(path, config=chain, code_revision="test")
    backup_path = Path(record["backup"])
    assert backup_path.exists()
    with (
        sqlite3.connect(backup_path) as source,
        sqlite3.connect(tmp_path / "restored.sqlite3") as restored,
    ):
        source.backup(restored)
        assert restored.execute("PRAGMA integrity_check").fetchone() == ("ok",)
        assert restored.execute("SELECT id, value FROM sample").fetchall() == [
            (1, "keep")
        ]
        assert restored.execute(
            "SELECT version_num FROM alembic_version"
        ).fetchone() == ("v1",)
    assert path.exists() and marker.exists()


def test_mig_02_unknown_revision_is_refused_without_mutation(tmp_path, chain):
    path = tmp_path / "unknown.sqlite3"
    old_database(path, chain)
    with sqlite3.connect(path) as conn:
        conn.execute("UPDATE alembic_version SET version_num='future'")
    before = path.read_bytes()
    with database_lock(path), pytest.raises(MigrationError, match="unknown revision"):
        migrate_locked(path, config=chain, code_revision="test")
    assert path.read_bytes() == before


def test_mig_04_partial_migration_does_not_start_and_backup_is_recoverable(
    tmp_path, chain
):
    path = tmp_path / "partially-migrated.sqlite3"
    old_database(path, chain)
    version = Path(chain.get_main_option("script_location")) / "versions" / "v2.py"
    version.write_text(
        """from alembic import op\nimport sqlalchemy as sa\nrevision = "v2"\ndown_revision = "v1"\nbranch_labels = None\ndepends_on = None\ndef upgrade():\n    op.create_table("partial", sa.Column("id", sa.Integer, primary_key=True))\n    raise RuntimeError("after schema change")\n"""
    )
    with (
        database_lock(path),
        pytest.raises(MigrationError, match="after schema change"),
    ):
        migrate_locked(path, config=chain, code_revision="test")
    marker = Path(str(path) + ".migration-failed.json")
    data = json.loads(marker.read_text())
    assert path.exists() and marker.exists()
    with database_lock(path), pytest.raises(MigrationError, match="Previous migration"):
        migrate_locked(path, config=chain, code_revision="test")
    with (
        sqlite3.connect(data["backup"]) as source,
        sqlite3.connect(tmp_path / "verified-copy.sqlite3") as restored,
    ):
        source.backup(restored)
        assert restored.execute("PRAGMA integrity_check").fetchone() == ("ok",)
        assert restored.execute("SELECT value FROM sample").fetchone() == ("keep",)
        assert restored.execute(
            "SELECT version_num FROM alembic_version"
        ).fetchone() == ("v1",)
        assert restored.execute(
            "SELECT count(*) FROM sqlite_master WHERE name='partial'"
        ).fetchone() == (0,)


def test_mig_04_existing_wal_reader_blocks_upgrade(tmp_path, chain):
    path = tmp_path / "in-use.sqlite3"
    old_database(path, chain)
    reader = sqlite3.connect(path)
    reader.execute("PRAGMA journal_mode=WAL")
    reader.execute("BEGIN")
    assert reader.execute("SELECT value FROM sample").fetchone() == ("keep",)
    try:
        with database_lock(path), pytest.raises(MigrationError, match="locked"):
            migrate_locked(path, config=chain, code_revision="test")
        assert reader.execute("SELECT value FROM sample").fetchone() == ("keep",)
    finally:
        reader.close()


def test_mig_04_other_process_cannot_acquire_application_lock(tmp_path):
    import subprocess
    import sys

    path = tmp_path / "locked.sqlite3"
    script = """import sys\nfrom pathlib import Path\nfrom backend.migrate import database_lock\nwith database_lock(Path(sys.argv[1])):\n    print("unexpected access")\n"""
    with database_lock(path):
        result = subprocess.run(
            [sys.executable, "-c", script, str(path)],
            capture_output=True,
            text=True,
            timeout=10,
        )
    assert result.returncode != 0
    assert "Database is in use" in result.stderr
