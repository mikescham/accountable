"""SQLite connection setup shared by application and migration tests."""

from pathlib import Path
from contextlib import contextmanager

from sqlalchemy import create_engine, event
from sqlalchemy.engine import URL


def make_engine(path: Path):
    engine = create_engine(URL.create("sqlite", database=str(path)))

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _record):
        # SQLite exposes foreign-key enforcement as a connection-level pragma.
        cursor = connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


@contextmanager
def write_transaction(engine):
    """Reserve SQLite's writer before service reads used to calculate a change."""
    from backend.schema import app_state

    with engine.begin() as connection:
        # A no-op Core update serializes read/modify/write operations.
        connection.execute(
            app_state.update()
            .where(app_state.c.id == 1)
            .values(initialized=app_state.c.initialized)
        )
        yield connection
