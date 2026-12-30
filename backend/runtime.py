"""Application lifetime: one process owns initialization and database access."""

import subprocess
from contextlib import contextmanager

from backend.config import database_path
from backend.db import make_engine
from backend.migrate import database_lock, migrate_locked
from backend.seed import initialize_samples


def code_revision():
    try:
        commit = subprocess.run(
            ["git", "rev-parse", "HEAD"], capture_output=True, text=True, check=True
        ).stdout.strip()
        changes = subprocess.run(
            ["git", "status", "--porcelain", "--untracked-files=normal"],
            capture_output=True,
            text=True,
            check=True,
        ).stdout
        return commit + ("+dirty" if changes else "")
    except (OSError, subprocess.CalledProcessError):
        return "unknown"


@contextmanager
def application_database(*, initialize=True):
    path = database_path()
    with database_lock(path):
        migrate_locked(path, code_revision=code_revision())
        engine = make_engine(path)
        try:
            if initialize:
                initialize_samples(engine)
            yield engine
        finally:
            engine.dispose()
