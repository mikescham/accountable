"""Provide local calendar dates and UTC timestamps, with an isolated test clock."""

import os
from datetime import UTC, datetime


def now() -> datetime:
    fixed = os.environ.get("ACCOUNTABLE_TEST_NOW")
    if fixed:
        if os.environ.get("ACCOUNTABLE_TEST_MODE") != "1":
            raise RuntimeError("The test clock may only be used in test mode")
        result = datetime.fromisoformat(fixed.replace("Z", "+00:00"))
        if result.tzinfo is None:
            raise ValueError("ACCOUNTABLE_TEST_NOW must include a timezone")
        return result.astimezone(UTC)
    return datetime.now(UTC)


def today():
    return now().astimezone().date()
