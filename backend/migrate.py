"""Migration coordination. Callers must hold the process lock while serving."""

import json
import os
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory
from filelock import FileLock, Timeout
from sqlalchemy import Column, MetaData, String, Table, inspect, select, update

from backend.backup import create_backup
from backend.db import make_engine
from backend.fsync import sync_directory
from backend.migration_policy import MigrationDecision, classify


class MigrationError(RuntimeError):
    pass


@contextmanager
def database_lock(path: Path):
    """Hold this lock for the entire lifetime of any application database access."""
    path = Path(path).resolve()
    path.parent.mkdir(parents=True, exist_ok=True)
    lock = FileLock(str(path) + ".lock", timeout=0)
    try:
        lock.acquire()
    except Timeout as exc:
        raise MigrationError(
            f"Database is in use: {path}. Stop other Accountable processes."
        ) from exc
    try:
        yield
    finally:
        lock.release()


def _history(config):
    script = ScriptDirectory.from_config(config)
    heads = script.get_heads()
    if len(heads) != 1:
        raise MigrationError("Migration history must have one head")
    revisions = list(reversed(list(script.walk_revisions())))
    previous = None
    for revision in revisions:
        if revision.down_revision != previous:
            raise MigrationError("Migration history must be linear")
        previous = revision.revision
    return tuple(revision.revision for revision in revisions), heads[0]


def _write_marker(path, details):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as file:
        json.dump(details, file)
        file.flush()
        os.fsync(file.fileno())
    sync_directory(path.parent)


def _record_failure(path, exc):
    """Enrich an existing marker without removing the crash-safe original."""
    temporary = Path(str(path) + "." + uuid4().hex + ".tmp")
    try:
        details = json.loads(path.read_text(encoding="utf-8"))
        details["state"] = "failed; inspect database and backup before recovery"
        details["error"] = f"{type(exc).__name__}: {exc}"
        _write_marker(temporary, details)
        os.replace(temporary, path)
        sync_directory(path.parent)
    except (OSError, ValueError):
        temporary.unlink(missing_ok=True)


def migrate_locked(path: Path, *, config: Config | None = None, code_revision: str):
    """Migrate while caller holds database_lock. No seeding is performed here.

    Existing databases are backed up from a read snapshot; upgrading that same
    SQLite transaction to a writer fails if another WAL writer committed after
    the snapshot. The lock coordinates Accountable processes, while SQLite's
    transaction protects against unrelated concurrent writers.
    """
    path = Path(path).resolve()
    config = config or Config("alembic.ini")
    history, head = _history(config)
    marker = Path(str(path) + ".migration-failed.json")
    if marker.exists():
        raise MigrationError(
            f"Previous migration is incomplete. Preserve the database and inspect {marker}, the backup and matching code before recovery; do not retry automatically."
        )
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = make_engine(path)
    version = Table(
        "alembic_version", MetaData(), Column("version_num", String, primary_key=True)
    )
    marker_written = False
    try:
        with engine.connect() as connection:
            raw = connection.connection.driver_connection
            raw.execute("BEGIN")
            tables = set(inspect(connection).get_table_names())
            revisions = (
                tuple(connection.execute(select(version.c.version_num)).scalars())
                if "alembic_version" in tables
                else ()
            )
            decision = classify(
                tables=tables, revisions=revisions, history=history, head=head
            )
            if decision == MigrationDecision.INCOMPATIBLE:
                raise MigrationError(
                    "Database has an unknown revision or unversioned data. Preserve it and use a compatible application version."
                )
            if decision == MigrationDecision.CURRENT:
                connection.rollback()
                return decision
            backup = None
            if decision == MigrationDecision.UPGRADE:
                if not revisions:
                    raise MigrationError("An upgrade requires a source revision")
                # Retain SQLite's strongest connection-level lock through the
                # upgrade. Existing WAL readers then prevent its promotion to
                # a writer, rather than observing a concurrent schema change.
                mode = connection.exec_driver_sql(
                    "PRAGMA locking_mode=EXCLUSIVE"
                ).scalar_one()
                if mode.lower() != "exclusive":
                    raise MigrationError(
                        "Could not acquire SQLite maintenance locking mode"
                    )
                backup = (
                    path.parent
                    / ".accountable-backups"
                    / f"{path.name}-{datetime.now(UTC):%Y%m%dT%H%M%S}-{uuid4().hex}.sqlite3"
                )
                create_backup(
                    raw,
                    backup,
                    source_revision=revisions[0],
                    target_revision=head,
                    code_revision=code_revision,
                )
            _write_marker(
                marker,
                {
                    "database": str(path),
                    "backup": str(backup) if backup else None,
                    "source_revision": revisions[0] if revisions else None,
                    "target_revision": head,
                    "code_revision": code_revision,
                    "state": "migration started; inspect and recover before retry",
                },
            )
            marker_written = True
            if decision == MigrationDecision.UPGRADE:
                # A no-op write upgrades the *same* snapshot. SQLite rejects it
                # if a concurrent WAL writer committed after our backup.
                connection.execute(
                    update(version).values(version_num=version.c.version_num)
                )
            config.attributes["connection"] = connection
            command.upgrade(config, head)
            if (
                decision == MigrationDecision.NEW
                and "app_state" in inspect(connection).get_table_names()
            ):
                # The revision backfills existing databases as initialized.
                # Only a genuinely new database needs the one-time sample seed.
                from backend.schema import app_state

                connection.execute(
                    update(app_state)
                    .where(app_state.c.id == 1)
                    .values(initialized=False)
                )
            if connection.exec_driver_sql("PRAGMA integrity_check").scalar() != "ok":
                raise MigrationError("Database integrity check failed after migration")
            if (
                connection.exec_driver_sql("PRAGMA foreign_key_check").first()
                is not None
            ):
                raise MigrationError("Foreign key check failed after migration")
            connection.commit()
            marker.unlink()
            sync_directory(marker.parent)
            return decision
    except Exception as exc:
        if marker_written:
            _record_failure(marker, exc)
        if isinstance(exc, MigrationError):
            raise
        suffix = (
            f" Inspect {marker} and retain the backup."
            if marker_written
            else " No schema changes were started."
        )
        raise MigrationError(f"Migration failed: {exc}.{suffix}") from exc
    finally:
        config.attributes.pop("connection", None)
        engine.dispose()
