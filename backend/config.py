"""Local paths; tests must explicitly select a database outside the working path."""

import os
from pathlib import Path

WORKING_DATABASE = (
    Path(__file__).resolve().parent.parent / "data" / "accountable.sqlite3"
)


def database_path() -> Path:
    configured = os.environ.get("ACCOUNTABLE_DATABASE_PATH")
    if os.environ.get("ACCOUNTABLE_TEST_MODE") == "1" and not configured:
        raise RuntimeError(
            "Tests must set ACCOUNTABLE_DATABASE_PATH to a disposable database"
        )
    path = (
        Path(configured).expanduser().resolve()
        if configured
        else WORKING_DATABASE.resolve()
    )
    if (
        os.environ.get("ACCOUNTABLE_TEST_MODE") == "1"
        and path == WORKING_DATABASE.resolve()
    ):
        raise RuntimeError("Tests cannot use the working database")
    return path
