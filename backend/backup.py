"""Consistent SQLite snapshot backup; migration coordination is the caller's job."""

import json
import os
import sqlite3
from pathlib import Path

from backend.fsync import sync_directory


def create_backup(
    source: sqlite3.Connection,
    destination: Path,
    *,
    source_revision: str,
    target_revision: str,
    code_revision: str,
) -> Path:
    """Back up an already-open SQLite connection and validate the resulting database.

    The migration coordinator must establish and protect the source snapshot and
    exclude competing writes. This function alone is not an upgrade lock.
    """
    destination = Path(destination)
    manifest = destination.with_suffix(destination.suffix + ".json")
    destination.parent.mkdir(parents=True, exist_ok=True)
    # Reserve both names without ever replacing an existing recovery artifact.
    fd = os.open(destination, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    os.close(fd)
    manifest_created = False
    try:
        mfd = os.open(manifest, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        manifest_created = True
        with os.fdopen(mfd, "w", encoding="utf-8") as record:
            with sqlite3.connect(destination) as target:
                source.backup(target)
                check = target.execute("PRAGMA integrity_check").fetchall()
                if check != [("ok",)]:
                    raise RuntimeError(f"Backup integrity check failed: {check!r}")
                foreign_keys = target.execute("PRAGMA foreign_key_check").fetchall()
                if foreign_keys:
                    raise RuntimeError(
                        f"Backup foreign key check failed: {foreign_keys!r}"
                    )
            json.dump(
                {
                    "source_revision": source_revision,
                    "target_revision": target_revision,
                    "code_revision": code_revision,
                    "backup_path": str(destination.resolve()),
                    "integrity_check": "ok",
                    "foreign_key_check": "ok",
                },
                record,
                indent=2,
            )
            record.write("\n")
            record.flush()
            os.fsync(record.fileno())
        with destination.open("rb+") as verified:
            os.fsync(verified.fileno())
        sync_directory(destination.parent)
        return manifest
    except BaseException:
        if manifest_created:
            manifest.unlink(missing_ok=True)
        destination.unlink(missing_ok=True)
        raise
