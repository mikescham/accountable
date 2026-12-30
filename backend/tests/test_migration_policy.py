import pytest

from backend.migration_policy import MigrationDecision as D, classify


@pytest.mark.parametrize(
    ("tables", "revisions", "expected"),
    [
        (set(), (), D.NEW),
        ({"organizations"}, (), D.INCOMPATIBLE),
        ({"alembic_version"}, (), D.INCOMPATIBLE),
        ({"alembic_version"}, ("v1",), D.UPGRADE),
        ({"alembic_version"}, ("v2",), D.CURRENT),
        ({"alembic_version"}, ("future",), D.INCOMPATIBLE),
        ({"alembic_version"}, ("v1", "v2"), D.INCOMPATIBLE),
    ],
)
def test_mig_02_startup_decisions(tables, revisions, expected):
    assert (
        classify(tables=tables, revisions=revisions, history=("v1", "v2"), head="v2")
        == expected
    )


@pytest.mark.parametrize("history", [(), ("v2", "v1"), ("v1", "v1", "v2")])
def test_mig_01_invalid_histories_rejected(history):
    with pytest.raises(ValueError):
        classify(tables=set(), revisions=(), history=history, head="v2")
