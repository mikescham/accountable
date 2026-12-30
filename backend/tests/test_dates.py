import os
import time
from datetime import date

import pytest
from backend.clock import today


@pytest.mark.skipif(
    not hasattr(time, "tzset"),
    reason="timezone switching is not supported on this platform",
)
@pytest.mark.parametrize(
    ("zone", "instant", "expected"),
    [
        ("UTC", "2027-01-01T00:30:00Z", date(2027, 1, 1)),
        ("America/New_York", "2027-01-01T00:30:00Z", date(2026, 12, 31)),
        ("America/New_York", "2026-03-08T07:30:00Z", date(2026, 3, 8)),
        ("Pacific/Auckland", "2026-12-31T12:00:00Z", date(2027, 1, 1)),
    ],
)
def test_data_07_local_calendar_at_boundaries(monkeypatch, zone, instant, expected):
    old = os.environ.get("TZ")
    try:
        monkeypatch.setenv("TZ", zone)
        monkeypatch.setenv("ACCOUNTABLE_TEST_MODE", "1")
        monkeypatch.setenv("ACCOUNTABLE_TEST_NOW", instant)
        time.tzset()
        assert today() == expected
    finally:
        if old is None:
            os.environ.pop("TZ", None)
        else:
            os.environ["TZ"] = old
        time.tzset()


def test_met_06_follow_up_window_and_activity_state(client):
    org = client.post("/api/organizations", json={"name": "Date Org"}).json()
    person = client.post(
        "/api/contacts",
        json={"name": "Date Person", "status": "lead", "organization_id": org["id"]},
    ).json()
    ids = {}
    for description, follow_up in [
        ("yesterday", "2026-06-11"),
        ("today", "2026-06-12"),
        ("seventh", "2026-06-19"),
        ("eighth", "2026-06-20"),
    ]:
        row = client.post(
            "/api/activities",
            json={
                "type": "note",
                "contact_id": person["id"],
                "description": description,
                "occurred_at": "2026-06-10T00:00:00Z",
                "follow_up_date": follow_up,
            },
        ).json()
        ids[description] = row["id"]
    data = client.get("/api/dashboard").json()
    assert ids["yesterday"] in {item["id"] for item in data["overdue"]}
    assert {ids["today"], ids["seventh"]} <= {item["id"] for item in data["upcoming"]}
    assert ids["eighth"] not in {
        item["id"] for item in data["upcoming"] + data["overdue"]
    }
    client.post(f"/api/organizations/{org['id']}/archive")
    assert ids["today"] in {
        item["id"] for item in client.get("/api/dashboard").json()["upcoming"]
    }
    client.post(f"/api/activities/{ids['today']}/archive")
    assert ids["today"] not in {
        item["id"] for item in client.get("/api/dashboard").json()["upcoming"]
    }
    client.post(f"/api/activities/{ids['today']}/restore")
    assert ids["today"] in {
        item["id"] for item in client.get("/api/dashboard").json()["upcoming"]
    }
