"""Classify migration states without mutating the database."""

from enum import Enum


class MigrationDecision(Enum):
    NEW = "new"
    CURRENT = "current"
    UPGRADE = "upgrade"
    INCOMPATIBLE = "incompatible"


def classify(
    *, tables: set[str], revisions: tuple[str, ...], history: tuple[str, ...], head: str
) -> MigrationDecision:
    """history contains the supported linear revision chain, oldest first."""
    if not history or history[-1] != head or len(set(history)) != len(history):
        raise ValueError("Expected a single linear migration history ending at head")
    if not revisions:
        return MigrationDecision.NEW if not tables else MigrationDecision.INCOMPATIBLE
    if len(revisions) != 1 or revisions[0] not in history:
        return MigrationDecision.INCOMPATIBLE
    return (
        MigrationDecision.CURRENT if revisions[0] == head else MigrationDecision.UPGRADE
    )
