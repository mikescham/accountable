import json
import sqlite3

import pytest
from backend.backup import create_backup


def test_mig_04_backup_includes_committed_wal_data_and_manifest(tmp_path):
    source_path = tmp_path / "source.sqlite3"
    source = sqlite3.connect(source_path)
    source.execute("PRAGMA journal_mode=WAL")
    source.execute("CREATE TABLE sample (value INTEGER)")
    source.execute("INSERT INTO sample VALUES (7)")
    source.commit()
    source.execute("BEGIN")
    assert source.execute("SELECT value FROM sample").fetchall() == [(7,)]
    backup = tmp_path / "backup.sqlite3"
    manifest = create_backup(
        source,
        backup,
        source_revision="one",
        target_revision="two",
        code_revision="code",
    )
    with sqlite3.connect(backup) as restored:
        assert restored.execute("SELECT value FROM sample").fetchall() == [(7,)]
        assert restored.execute("PRAGMA integrity_check").fetchone() == ("ok",)
    assert json.loads(manifest.read_text()) == {
        "source_revision": "one",
        "target_revision": "two",
        "code_revision": "code",
        "backup_path": str(backup.resolve()),
        "integrity_check": "ok",
        "foreign_key_check": "ok",
    }
    source.close()


def test_mig_04_backup_never_replaces_existing_artifacts(tmp_path):
    backup = tmp_path / "backup.sqlite3"
    backup.write_bytes(b"existing")
    with sqlite3.connect(":memory:") as source:
        with pytest.raises(FileExistsError):
            create_backup(
                source,
                backup,
                source_revision="a",
                target_revision="b",
                code_revision="c",
            )
    assert backup.read_bytes() == b"existing"


def test_mig_04_backup_cleans_up_when_manifest_exists(tmp_path):
    backup = tmp_path / "backup.sqlite3"
    manifest = tmp_path / "backup.sqlite3.json"
    manifest.write_text("preserve")
    with sqlite3.connect(":memory:") as source:
        with pytest.raises(FileExistsError):
            create_backup(
                source,
                backup,
                source_revision="a",
                target_revision="b",
                code_revision="c",
            )
    assert not backup.exists()
    assert manifest.read_text() == "preserve"


def test_mig_04_read_snapshot_excludes_later_wal_commit(tmp_path):
    source = sqlite3.connect(tmp_path / "source.sqlite3")
    source.execute("PRAGMA journal_mode=WAL")
    source.execute("CREATE TABLE sample (value INTEGER)")
    source.execute("INSERT INTO sample VALUES (1)")
    source.commit()
    source.execute("BEGIN")
    assert source.execute("SELECT * FROM sample").fetchall() == [(1,)]
    with sqlite3.connect(tmp_path / "source.sqlite3") as writer:
        writer.execute("INSERT INTO sample VALUES (2)")
    destination = tmp_path / "backup.sqlite3"
    create_backup(
        source,
        destination,
        source_revision="one",
        target_revision="two",
        code_revision="code",
    )
    with sqlite3.connect(destination) as snapshot:
        assert snapshot.execute("SELECT * FROM sample").fetchall() == [(1,)]
    source.close()


def test_mig_04_invalid_foreign_keys_fail_backup_validation(tmp_path):
    source = sqlite3.connect(tmp_path / "source.sqlite3")
    source.execute("CREATE TABLE parent (id INTEGER PRIMARY KEY)")
    source.execute("CREATE TABLE child (parent_id INTEGER REFERENCES parent(id))")
    source.execute("INSERT INTO child VALUES (99)")
    source.commit()
    backup = tmp_path / "invalid.sqlite3"
    with pytest.raises(RuntimeError, match="foreign key"):
        create_backup(
            source,
            backup,
            source_revision="one",
            target_revision="two",
            code_revision="test",
        )
    assert not backup.exists()
    assert not backup.with_suffix(".sqlite3.json").exists()
    source.close()
