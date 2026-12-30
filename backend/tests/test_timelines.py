def test_stage_03_history_stays_with_contact_at_transition(client):
    org = client.post("/api/organizations", json={"name": "History"}).json()
    first = client.post(
        "/api/contacts",
        json={"name": "First", "status": "lead", "organization_id": org["id"]},
    ).json()
    second = client.post(
        "/api/contacts",
        json={"name": "Second", "status": "lead", "organization_id": org["id"]},
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Deal",
            "organization_id": org["id"],
            "main_contact_id": first["id"],
            "stage": "new",
            "value_cents": 1,
            "expected_close_date": "2026-07-01",
        },
    ).json()
    client.post(
        f"/api/deals/{deal['id']}/move", json={"stage": "qualified", "position": 0}
    )
    client.patch(f"/api/deals/{deal['id']}", json={"main_contact_id": second["id"]})
    client.post(
        f"/api/deals/{deal['id']}/move", json={"stage": "proposal", "position": 0}
    )
    first_events = client.get(f"/api/contacts/{first['id']}/timeline").json()["items"]
    second_events = client.get(f"/api/contacts/{second['id']}/timeline").json()["items"]
    assert [(e["previous_stage"], e["new_stage"]) for e in first_events] == [
        ("new", "qualified")
    ]
    assert [(e["previous_stage"], e["new_stage"]) for e in second_events] == [
        ("qualified", "proposal")
    ]
