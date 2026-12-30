from datetime import date

from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import select
from backend.app import app
from backend.db import make_engine
from backend.schema import organizations
from backend.schemas import (
    ActivityCreate,
    ContactCreate,
    DealCreate,
    OrganizationCreate,
)
from backend.services.records import (
    archive,
    change_stage,
    create_activity,
    create_contact,
    create_deal,
    create_organization,
)


def test_env_04_first_start_and_restart_preserve_changes(tmp_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_MODE", "1")
    monkeypatch.setenv("ACCOUNTABLE_DATABASE_PATH", str(tmp_path / "runtime.sqlite3"))
    with TestClient(app) as client:
        assert client.get("/api/health").status_code == 200
        with app.state.engine.begin() as connection:
            row = connection.execute(select(organizations.c.id).limit(1)).scalar_one()
            connection.execute(
                organizations.update()
                .where(organizations.c.id == row)
                .values(name="User change")
            )
    with TestClient(app):
        with app.state.engine.connect() as connection:
            assert (
                connection.execute(
                    select(organizations.c.name).where(organizations.c.id == row)
                ).scalar_one()
                == "User change"
            )


def test_env_04_restart_preserves_links_activity_events_and_order(
    tmp_path, monkeypatch
):
    monkeypatch.setenv("ACCOUNTABLE_TEST_MODE", "1")
    monkeypatch.setenv("ACCOUNTABLE_DATABASE_PATH", str(tmp_path / "restart.sqlite3"))
    monkeypatch.setenv("ACCOUNTABLE_TEST_NOW", "2026-06-12T12:00:00Z")
    with TestClient(app) as client:
        org = client.post("/api/organizations", json={"name": "Persistent Org"}).json()
        person = client.post(
            "/api/contacts",
            json={
                "name": "Persistent Person",
                "organization_id": org["id"],
                "status": "qualified",
            },
        ).json()

        def make(name):
            return client.post(
                "/api/deals",
                json={
                    "name": name,
                    "organization_id": org["id"],
                    "main_contact_id": person["id"],
                    "stage": "new",
                    "value_cents": 100,
                    "expected_close_date": "2026-07-01",
                },
            ).json()

        first, second = make("Persist first"), make("Persist second")
        activity = client.post(
            "/api/activities",
            json={
                "type": "note",
                "deal_id": first["id"],
                "description": "Persist note",
                "occurred_at": "2026-06-12T09:00:00Z",
                "follow_up_date": "2026-06-13",
            },
        ).json()
        assert (
            client.patch(
                f"/api/activities/{activity['id']}", json={"done": True}
            ).status_code
            == 200
        )
        assert (
            client.post(
                f"/api/deals/{first['id']}/move",
                json={"stage": "proposal", "position": 0},
            ).status_code
            == 200
        )
        assert (
            client.post(
                f"/api/deals/{second['id']}/move",
                json={"stage": "proposal", "position": 0},
            ).status_code
            == 200
        )
        assert client.post(f"/api/organizations/{org['id']}/archive").status_code == 200
        before = client.get("/api/pipeline").json()
    with TestClient(app) as client:
        saved = client.get(f"/api/deals/{first['id']}").json()
        assert (
            saved["organization_id"] == org["id"]
            and saved["organization"]["archived_at"]
        )
        assert saved["main_contact_id"] == person["id"] and saved["stage"] == "proposal"
        assert client.get(f"/api/activities/{activity['id']}").json()["done"] is True
        events = client.get(f"/api/deals/{first['id']}/timeline").json()["items"]
        assert {row["entry_type"] for row in events} == {"activity", "stage_event"}
        assert client.get("/api/pipeline").json() == before


def test_mig_02_real_startup_upgrades_populated_v1_without_reseeding(
    tmp_path, monkeypatch
):
    from alembic import command

    path = tmp_path / "old.sqlite3"
    monkeypatch.setenv("ACCOUNTABLE_TEST_MODE", "1")
    monkeypatch.setenv("ACCOUNTABLE_DATABASE_PATH", str(path))
    monkeypatch.setenv("ACCOUNTABLE_TEST_NOW", "2026-06-12T12:00:00Z")
    engine = make_engine(path)
    config = Config("alembic.ini")
    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.upgrade(config, "71e8e32999d3")
        org = create_organization(conn, OrganizationCreate(name="Old data"))
        person = create_contact(
            conn,
            ContactCreate(name="Old person", organization_id=org["id"], status="lead"),
        )
        deal = create_deal(
            conn,
            DealCreate(
                name="Old deal",
                organization_id=org["id"],
                main_contact_id=person["id"],
                stage="new",
                value_cents=999,
                expected_close_date=date(2026, 7, 1),
            ),
        )
        change_stage(conn, deal["id"], "won", 0)
        second = create_deal(
            conn,
            DealCreate(
                name="Second old win",
                organization_id=org["id"],
                main_contact_id=person["id"],
                stage="won",
                probability=37,
                value_cents=12345,
                expected_close_date=date(2026, 7, 2),
            ),
        )
        activity = create_activity(
            conn,
            ActivityCreate(
                type="call",
                deal_id=deal["id"],
                description="Old completed follow-up",
                occurred_at="2026-06-11T09:00:00Z",
                follow_up_date=date(2026, 6, 13),
                done=True,
            ),
        )
        archive(conn, "activities", activity["id"])
        archive(conn, "organizations", org["id"])
    engine.dispose()
    with TestClient(app) as client:
        saved = client.get(f"/api/deals/{deal['id']}").json()
        assert saved["value_cents"] == 999 and saved["organization"]["archived_at"]
        assert saved["stage"] == "won" and saved["actual_close_date"] == "2026-06-12"
        assert len(client.get(f"/api/deals/{deal['id']}/timeline").json()["items"]) == 1
        archived = client.get(
            f"/api/deals/{deal['id']}/timeline?archive=archived"
        ).json()["items"]
        assert (
            len(archived) == 1
            and archived[0]["id"] == activity["id"]
            and archived[0]["done"]
        )
        assert archived[0]["follow_up_date"] == "2026-06-13"
        other = client.get(f"/api/deals/{second['id']}").json()
        assert (
            other["probability"] == 37
            and other["value_cents"] == 12345
            and other["main_contact_id"] == person["id"]
        )
        assert other["created_at"] == "2026-06-12T12:00:00Z"
        won_ids = [
            item["id"]
            for item in next(
                c
                for c in client.get("/api/pipeline").json()["columns"]
                if c["stage"] == "won"
            )["deals"]
        ]
        assert won_ids == [deal["id"], second["id"]]
        assert client.get("/api/organizations?archive=archived").json()["total"] == 1
        assert client.get("/api/organizations").json()["total"] == 0
    backups = list((tmp_path / ".accountable-backups").glob("*.json"))
    assert len(backups) == 1
    with TestClient(app) as client:
        assert client.get(f"/api/deals/{deal['id']}").status_code == 200
    assert len(list((tmp_path / ".accountable-backups").glob("*.json"))) == 1


def test_mig_04_failure_marker_prevents_api_readiness(tmp_path, monkeypatch):
    import pytest
    from backend.migrate import MigrationError

    path = tmp_path / "failed.sqlite3"
    monkeypatch.setenv("ACCOUNTABLE_TEST_MODE", "1")
    monkeypatch.setenv("ACCOUNTABLE_DATABASE_PATH", str(path))
    path.with_name(path.name + ".migration-failed.json").write_text("{}")
    with pytest.raises(MigrationError, match="Previous migration"):
        with TestClient(app):
            pass
