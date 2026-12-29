import pytest
from alembic import command
from alembic.config import Config
from backend.db import make_engine


@pytest.fixture
def database(tmp_path, monkeypatch):
    monkeypatch.setenv('ACCOUNTABLE_TEST_MODE', '1')
    monkeypatch.setenv('ACCOUNTABLE_TEST_NOW', '2026-06-12T12:00:00Z')
    monkeypatch.setenv('TZ', 'UTC')
    engine = make_engine(tmp_path / 'test.sqlite3')
    config = Config('alembic.ini')
    with engine.begin() as connection:
        config.attributes['connection'] = connection
        command.upgrade(config, 'head')
    yield engine
    engine.dispose()
