import pytest
from fastapi.testclient import TestClient
from backend.app import app


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_MODE", "1")
    monkeypatch.setenv("ACCOUNTABLE_DATABASE_PATH", str(tmp_path / "api.sqlite3"))
    monkeypatch.setenv("ACCOUNTABLE_TEST_NOW", "2026-06-12T12:00:00Z")
    with TestClient(app) as client:
        yield client


def test_api_02_create_edit_archive_restore_all_resources(client):
    org = client.post("/api/organizations", json={"name": "  New Org  "})
    assert org.status_code == 201
    assert org.json()["name"] == "New Org"
    oid = org.json()["id"]
    contact = client.post(
        "/api/contacts",
        json={"name": "Client", "organization_id": oid, "status": "lead"},
    )
    assert contact.status_code == 201
    cid = contact.json()["id"]
    deal = client.post(
        "/api/deals",
        json={
            "name": "Deal",
            "organization_id": oid,
            "main_contact_id": cid,
            "stage": "new",
            "value_cents": 101,
            "expected_close_date": "2026-07-01",
        },
    )
    assert deal.status_code == 201
    did = deal.json()["id"]
    activity = client.post(
        "/api/activities",
        json={
            "type": "call",
            "deal_id": did,
            "description": "Call",
            "occurred_at": "2026-06-12T11:00:00Z",
        },
    )
    assert activity.status_code == 201
    for kind, ident, patch in [
        ("organizations", oid, {"name": "Updated"}),
        ("contacts", cid, {"status": "customer"}),
        ("deals", did, {"probability": 45}),
        ("activities", activity.json()["id"], {"done": True}),
    ]:
        path = f"/api/{kind}/{ident}"
        assert client.get(path).status_code == 200
        updated = client.patch(path, json=patch)
        assert updated.status_code == 200 and all(
            updated.json()[k] == v for k, v in patch.items()
        )
        assert client.post(path + "/archive").status_code == 200
        assert client.patch(path, json=patch).status_code == 409
        assert client.get(path).status_code == 200
        assert client.post(path + "/restore").status_code == 200


def test_api_07_validation_and_no_partial_change(client):
    org = client.post("/api/organizations", json={"name": "Org"}).json()
    bad = client.patch(
        f"/api/organizations/{org['id']}", json={"id": "x", "name": "Changed"}
    )
    assert bad.status_code == 422 and bad.json()["code"] == "validation_error"
    assert client.get(f"/api/organizations/{org['id']}").json()["name"] == "Org"
    assert client.get("/api/organizations/missing").status_code == 404
    assert client.get("/api/contacts?status=invalid").status_code == 422


def test_cross_origin_form_cannot_archive_or_restore(client):
    org = client.post("/api/organizations", json={"name": "Protected"}).json()
    path = f"/api/organizations/{org['id']}"
    headers = {
        "Origin": "https://attacker.example",
        "Content-Type": "application/x-www-form-urlencoded",
    }
    preflight = client.options(
        path + "/archive",
        headers={
            "Origin": "https://attacker.example",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "x-accountable-request",
        },
    )
    assert "access-control-allow-origin" not in preflight.headers
    assert (
        client.post(path + "/archive", headers=headers, content="").status_code == 403
    )
    assert client.get(path).json()["archived_at"] is None
    assert (
        client.post(
            path + "/archive",
            headers={"Origin": "http://127.0.0.1:5173", "X-Accountable-Request": "1"},
        ).status_code
        == 200
    )
    assert (
        client.post(path + "/restore", headers=headers, content="").status_code == 403
    )
    assert client.get(path).json()["archived_at"] is not None


def test_data_07_activity_time_is_persisted_as_utc(client):
    org = client.post("/api/organizations", json={"name": "Time"}).json()
    contact = client.post(
        "/api/contacts",
        json={"name": "Clock", "organization_id": org["id"], "status": "lead"},
    ).json()
    response = client.post(
        "/api/activities",
        json={
            "type": "call",
            "contact_id": contact["id"],
            "description": "Time zone",
            "occurred_at": "2026-06-12T10:00:00-04:00",
        },
    )
    assert response.status_code == 201
    assert response.json()["occurred_at"] == "2026-06-12T14:00:00Z"
    changed = client.patch(
        f"/api/activities/{response.json()['id']}",
        json={"occurred_at": "2026-06-13T09:30:00+02:00"},
    )
    assert changed.json()["occurred_at"] == "2026-06-13T07:30:00Z"


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals", "activities"])
def test_api_02_every_collection_and_detail_route_has_saved_json(client, kind):
    org = client.post("/api/organizations", json={"name": "Route matrix org"}).json()
    contact = client.post(
        "/api/contacts",
        json={
            "name": "Route matrix person",
            "organization_id": org["id"],
            "status": "lead",
        },
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Route matrix deal",
            "organization_id": org["id"],
            "main_contact_id": contact["id"],
            "stage": "new",
            "value_cents": 123,
            "expected_close_date": "2026-07-01",
        },
    ).json()
    activity = client.post(
        "/api/activities",
        json={
            "type": "note",
            "deal_id": deal["id"],
            "description": "Route matrix note",
            "occurred_at": "2026-06-12T11:00:00Z",
        },
    ).json()
    record = {
        "organizations": org,
        "contacts": contact,
        "deals": deal,
        "activities": activity,
    }[kind]
    collection = client.get(
        f"/api/{kind}", params={"q": "Route matrix", "page_size": 100}
    )
    assert collection.status_code == 200
    assert record["id"] in {item["id"] for item in collection.json()["items"]}
    path = f"/api/{kind}/{record['id']}"
    assert client.get(path).json()["id"] == record["id"]
    assert client.get(f"/api/{kind}/missing-id").status_code == 404
    assert client.patch(f"/api/{kind}/missing-id", json={}).status_code == 404
    archived = client.post(path + "/archive")
    assert archived.status_code == 200 and archived.json()["archived_at"]
    assert record["id"] not in {
        item["id"] for item in client.get(f"/api/{kind}").json()["items"]
    }
    assert record["id"] in {
        item["id"]
        for item in client.get(f"/api/{kind}", params={"archive": "archived"}).json()[
            "items"
        ]
    }
    restored = client.post(path + "/restore")
    assert restored.status_code == 200 and restored.json()["archived_at"] is None


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals", "activities"])
@pytest.mark.parametrize(
    "params,field",
    [
        ({"sort": "unsupported"}, "sort"),
        ({"direction": "sideways"}, "direction"),
        ({"page": "0"}, "page"),
        ({"page_size": "101"}, "page"),
        ({"archive": "all"}, "archive"),
        ({"surprise": "value"}, "surprise"),
    ],
)
def test_api_05_collection_rejects_invalid_query_for_every_resource(
    client, kind, params, field
):
    response = client.get(f"/api/{kind}", params=params)
    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "invalid_query" and body["message"]
    assert field in body["fields"]
