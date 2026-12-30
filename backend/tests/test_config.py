from pathlib import Path

import pytest

from backend.config import WORKING_DATABASE, database_path


def test_qa_02_requires_explicit_test_path(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_MODE", "1")
    monkeypatch.delenv("ACCOUNTABLE_DATABASE_PATH", raising=False)
    with pytest.raises(RuntimeError, match="disposable"):
        database_path()


def test_qa_02_rejects_working_path(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_MODE", "1")
    monkeypatch.setenv("ACCOUNTABLE_DATABASE_PATH", str(WORKING_DATABASE))
    with pytest.raises(RuntimeError, match="working database"):
        database_path()


def test_env_04_test_path_does_not_modify_working_file(monkeypatch, tmp_path):
    working_sentinel = tmp_path / "working.sqlite3"
    working_sentinel.write_bytes(b"keep me")
    monkeypatch.setenv("ACCOUNTABLE_TEST_MODE", "1")
    monkeypatch.setenv("ACCOUNTABLE_DATABASE_PATH", str(tmp_path / "test.sqlite3"))
    assert database_path() == Path(tmp_path / "test.sqlite3").resolve()
    assert working_sentinel.read_bytes() == b"keep me"
