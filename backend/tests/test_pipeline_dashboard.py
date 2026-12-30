def test_pipeline_reports_archived_organization(client):
    org = client.post("/api/organizations", json={"name": "Archived org"}).json()
    person = client.post(
        "/api/contacts",
        json={"name": "Person", "organization_id": org["id"], "status": "lead"},
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Deal",
            "organization_id": org["id"],
            "main_contact_id": person["id"],
            "stage": "new",
            "value_cents": 100,
            "expected_close_date": "2026-07-01",
        },
    ).json()
    client.post(f"/api/organizations/{org['id']}/archive")
    cards = client.get("/api/pipeline").json()["columns"][0]["deals"]
    assert (
        next(card for card in cards if card["id"] == deal["id"])[
            "organization_archived_at"
        ]
        is not None
    )


def test_met_01_03_pipeline_and_archived_won_history(client):
    org = client.post("/api/organizations", json={"name": "Metrics"}).json()
    person = client.post(
        "/api/contacts",
        json={"name": "Contact", "organization_id": org["id"], "status": "lead"},
    ).json()
    before = client.get("/api/dashboard").json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Revenue",
            "organization_id": org["id"],
            "main_contact_id": person["id"],
            "stage": "new",
            "value_cents": 101,
            "probability": 50,
            "expected_close_date": "2026-07-01",
        },
    ).json()
    current = client.get("/api/dashboard").json()
    assert current["open_value_cents"] == before["open_value_cents"] + 101
    assert current["expected_cents"] == before["expected_cents"] + 51
    moved = client.post(
        f"/api/deals/{deal['id']}/move", json={"stage": "won", "position": 0}
    )
    assert moved.status_code == 200
    assert moved.json()["deal"]["actual_close_date"] == "2026-06-12"
    after = client.get("/api/dashboard").json()
    assert after["open_value_cents"] == before["open_value_cents"]
    assert (
        after["won_months"][-1]["value_cents"]
        == before["won_months"][-1]["value_cents"] + 101
    )
    won_count = next(
        col["count"]
        for col in client.get("/api/pipeline").json()["columns"]
        if col["stage"] == "won"
    )
    assert client.post(f"/api/deals/{deal['id']}/archive").status_code == 200
    assert client.get("/api/dashboard").json()["won_months"] == after["won_months"]
    assert (
        next(
            col["count"]
            for col in client.get("/api/pipeline").json()["columns"]
            if col["stage"] == "won"
        )
        == won_count - 1
    )
    timeline = client.get(f"/api/contacts/{person['id']}/timeline").json()["items"]
    assert any(
        row["entry_type"] == "stage_event" and row["deal_id"] == deal["id"]
        for row in timeline
    )


def test_met_06_archived_subject_tasks_remain_actionable(client):
    org = client.post("/api/organizations", json={"name": "Tasks"}).json()
    person = client.post(
        "/api/contacts",
        json={"name": "Task owner", "organization_id": org["id"], "status": "lead"},
    ).json()
    activity = client.post(
        "/api/activities",
        json={
            "type": "call",
            "contact_id": person["id"],
            "description": "Overdue call",
            "occurred_at": "2026-06-10T00:00:00Z",
            "follow_up_date": "2026-06-11",
        },
    ).json()
    assert client.post(f"/api/contacts/{person['id']}/archive").status_code == 200
    tasks = client.get("/api/dashboard").json()["overdue"]
    assert any(
        task["id"] == activity["id"] and task["subject_archived"] for task in tasks
    )
    assert (
        client.patch(
            f"/api/activities/{activity['id']}", json={"done": True}
        ).status_code
        == 200
    )
    assert all(
        task["id"] != activity["id"]
        for task in client.get("/api/dashboard").json()["overdue"]
    )


def test_met_03_won_history_survives_archive_and_disappears_when_reopened(client):
    from datetime import date
    from backend.app import app
    from backend.schema import deals

    org = client.post("/api/organizations", json={"name": "Historical Org"}).json()
    person = client.post(
        "/api/contacts",
        json={
            "name": "Historical Person",
            "status": "lead",
            "organization_id": org["id"],
        },
    ).json()
    old = client.post(
        "/api/deals",
        json={
            "name": "Old win",
            "organization_id": org["id"],
            "main_contact_id": person["id"],
            "stage": "won",
            "value_cents": 101,
            "expected_close_date": "2026-06-01",
        },
    ).json()
    with app.state.engine.begin() as conn:
        conn.execute(
            deals.update()
            .where(deals.c.id == old["id"])
            .values(actual_close_date=date(2026, 1, 20))
        )
    before = client.get("/api/dashboard").json()["won_months"]
    assert before[0]["month"] == "2026-01"
    client.post(f"/api/deals/{old['id']}/archive")
    assert client.get("/api/dashboard").json()["won_months"] == before
    client.post(f"/api/deals/{old['id']}/restore")
    assert client.get("/api/dashboard").json()["won_months"] == before
    client.post(f"/api/deals/{old['id']}/move", json={"stage": "new", "position": 0})
    after = client.get("/api/dashboard").json()["won_months"]
    assert after[0]["count"] == before[0]["count"] - 1
    assert after[0]["value_cents"] == before[0]["value_cents"] - 101
