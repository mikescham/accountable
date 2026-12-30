def test_api_05_search_sort_page_and_archived_filters(client):
    for name in ("Search Zed", "Search Alpha", "Search Mid"):
        assert (
            client.post(
                "/api/organizations", json={"name": name, "notes": "distinct needle"}
            ).status_code
            == 201
        )
    response = client.get(
        "/api/organizations",
        params={
            "q": "distinct needle",
            "sort": "name",
            "direction": "asc",
            "page_size": 2,
            "page": 1,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 3 and [r["name"] for r in data["items"]] == [
        "Search Alpha",
        "Search Mid",
    ]
    second = client.get(
        "/api/organizations", params={"q": "Search", "page_size": 2, "page": 2}
    ).json()
    assert [row["name"] for row in second["items"]] == ["Search Zed"]
    assert client.get("/api/organizations?sort=bad").status_code == 422
    assert client.get("/api/organizations?page_size=101").status_code == 422
    target = data["items"][0]["id"]
    client.post(f"/api/organizations/{target}/archive")
    assert client.get("/api/organizations", params={"q": "Search"}).json()["total"] == 2
    assert (
        client.get(
            "/api/organizations", params={"q": "Search", "archive": "archived"}
        ).json()["total"]
        == 1
    )


def test_api_05_default_and_max_page_sizes_count_before_pagination(client):
    created = []
    for index in range(101):
        response = client.post(
            "/api/organizations", json={"name": f"Page bound {index:03d}"}
        )
        assert response.status_code == 201
        created.append(response.json()["id"])
    first = client.get("/api/organizations", params={"q": "Page bound"}).json()
    assert first["page"] == 1 and first["page_size"] == 25
    assert first["total"] == 101 and len(first["items"]) == 25
    largest = client.get(
        "/api/organizations", params={"q": "Page bound", "page_size": 100}
    ).json()
    assert largest["total"] == 101 and len(largest["items"]) == 100
    assert [row["name"] for row in largest["items"]] == [
        f"Page bound {index:03d}" for index in range(100)
    ]
    last = client.get(
        "/api/organizations", params={"q": "Page bound", "page_size": 100, "page": 2}
    ).json()
    assert last["total"] == 101 and last["page"] == 2 and len(last["items"]) == 1
    assert last["items"][0]["id"] == created[-1]


def test_api_06_contact_status_and_organization_filters(client):
    org = client.post("/api/organizations", json={"name": "Only Org"}).json()
    for name, status in [("Alice", "lead"), ("Bob", "customer"), ("Carol", "lead")]:
        client.post(
            "/api/contacts",
            json={"name": name, "status": status, "organization_id": org["id"]},
        )
    items = client.get(
        "/api/contacts", params={"status": "lead", "organization_id": org["id"]}
    ).json()
    assert [item["name"] for item in items["items"]] == ["Alice", "Carol"]
    assert items["total"] == 2


def test_org_01_every_search_field(client):
    org = client.post(
        "/api/organizations",
        json={
            "name": "Mango Test",
            "industry": "Bespoke Quarry",
            "website": "https://example.test/nova",
            "notes": "Rare comment",
        },
    ).json()
    for query in ("mango test", "bespoke quarry", "example.test/nova", "rare comment"):
        data = client.get("/api/organizations", params={"q": query}).json()
        assert org["id"] in {item["id"] for item in data["items"]}


def test_con_01_and_deal_01_every_search_field(client):
    org = client.post("/api/organizations", json={"name": "Unique Baker"}).json()
    contact = client.post(
        "/api/contacts",
        json={
            "name": "Unique Florence",
            "status": "customer",
            "organization_id": org["id"],
            "email": "florence-special@example.com",
            "phone": "555-917-0001",
            "job_title": "Unusual Architect",
        },
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Unique Sunrise",
            "organization_id": org["id"],
            "main_contact_id": contact["id"],
            "stage": "new",
            "value_cents": 123,
            "expected_close_date": "2026-07-01",
        },
    ).json()
    for query in (
        "unique florence",
        "unique baker",
        "florence-special",
        "555-917-0001",
        "unusual architect",
    ):
        assert contact["id"] in {
            item["id"]
            for item in client.get("/api/contacts", params={"q": query}).json()["items"]
        }
    for query in ("unique sunrise", "unique baker", "unique florence"):
        assert deal["id"] in {
            item["id"]
            for item in client.get("/api/deals", params={"q": query}).json()["items"]
        }


def test_api_05_all_displayed_sort_columns_and_stable_ties(client):
    first = client.post(
        "/api/organizations",
        json={"name": "Sort Org A", "industry": "Alpha", "website": "https://a.test"},
    ).json()
    second = client.post(
        "/api/organizations",
        json={"name": "Sort Org B", "industry": "Zulu", "website": "https://z.test"},
    ).json()
    a = client.post(
        "/api/contacts",
        json={
            "name": "Sort Person A",
            "organization_id": first["id"],
            "status": "customer",
            "email": "a@example.com",
            "phone": "111",
        },
    ).json()
    b = client.post(
        "/api/contacts",
        json={
            "name": "Sort Person B",
            "organization_id": second["id"],
            "status": "lead",
            "email": "z@example.com",
            "phone": "999",
        },
    ).json()
    for name, org, contact, stage, value, probability, when in [
        ("Sort Deal A", first, a, "new", 100, 10, "2026-06-15"),
        ("Sort Deal B", second, b, "qualified", 900, 90, "2026-07-15"),
    ]:
        assert (
            client.post(
                "/api/deals",
                json={
                    "name": name,
                    "organization_id": org["id"],
                    "main_contact_id": contact["id"],
                    "stage": stage,
                    "value_cents": value,
                    "probability": probability,
                    "expected_close_date": when,
                },
            ).status_code
            == 201
        )
    columns = {
        "organizations": [
            ("name", "name"),
            ("industry", "industry"),
            ("website", "website"),
            ("contact_count", "contact_count"),
            ("deal_count", "deal_count"),
        ],
        "contacts": [
            ("name", "name"),
            ("organization", "organization_name"),
            ("email", "email"),
            ("phone", "phone"),
            ("status", "status"),
        ],
        "deals": [
            ("name", "name"),
            ("organization", "organization_name"),
            ("main_contact", "main_contact_name"),
            ("stage", "stage"),
            ("value_cents", "value_cents"),
            ("probability", "probability"),
            ("expected_close_date", "expected_close_date"),
            ("actual_close_date", "actual_close_date"),
        ],
    }
    for kind, fields in columns.items():
        for sort, field in fields:
            data = client.get(
                f"/api/{kind}", params={"q": "Sort", "sort": sort, "direction": "asc"}
            ).json()
            assert data["total"] == 2, (kind, sort, data)
            values = [item[field] for item in data["items"]]
            if all(value is not None for value in values):
                assert values == sorted(values), (kind, sort, values)
            if values[0] == values[1]:
                assert [item["id"] for item in data["items"]] == sorted(
                    item["id"] for item in data["items"]
                )


def test_api_06_activity_subject_filters_and_archive_view(client):
    org = client.post("/api/organizations", json={"name": "Subject filter org"}).json()
    person = client.post(
        "/api/contacts",
        json={
            "name": "Subject filter person",
            "organization_id": org["id"],
            "status": "lead",
        },
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Subject filter deal",
            "organization_id": org["id"],
            "main_contact_id": person["id"],
            "stage": "new",
            "value_cents": 100,
            "expected_close_date": "2026-07-01",
        },
    ).json()
    common = {
        "type": "note",
        "description": "Subject filter record",
        "occurred_at": "2026-06-12T10:00:00Z",
    }
    contact_activity = client.post(
        "/api/activities", json=common | {"contact_id": person["id"]}
    ).json()
    deal_activity = client.post(
        "/api/activities", json=common | {"deal_id": deal["id"]}
    ).json()
    for params, expected in [
        (
            {"subject_type": "contact", "subject_id": person["id"]},
            contact_activity["id"],
        ),
        ({"subject_type": "deal", "subject_id": deal["id"]}, deal_activity["id"]),
        ({"subject_id": person["id"]}, contact_activity["id"]),
    ]:
        found = client.get("/api/activities", params=params).json()["items"]
        assert [item["id"] for item in found] == [expected]
    client.post(f"/api/activities/{contact_activity['id']}/archive")
    assert (
        client.get("/api/activities", params={"subject_id": person["id"]}).json()[
            "total"
        ]
        == 0
    )
    assert (
        client.get(
            "/api/activities",
            params={"subject_id": person["id"], "archive": "archived"},
        ).json()["total"]
        == 1
    )


def test_nav_05_archived_link_metadata_and_active_child_counts(client):
    org = client.post("/api/organizations", json={"name": "Linked organization"}).json()
    contact = client.post(
        "/api/contacts",
        json={"name": "Linked contact", "organization_id": org["id"], "status": "lead"},
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Linked deal",
            "organization_id": org["id"],
            "main_contact_id": contact["id"],
            "stage": "new",
            "value_cents": 100,
            "expected_close_date": "2026-07-01",
        },
    ).json()
    assert (
        client.get("/api/organizations", params={"q": "Linked organization"}).json()[
            "items"
        ][0]["contact_count"]
        == 1
    )
    client.post(f"/api/contacts/{contact['id']}/archive")
    listed = client.get(
        "/api/organizations", params={"q": "Linked organization"}
    ).json()["items"][0]
    assert listed["contact_count"] == 0 and listed["deal_count"] == 1
    assert (
        client.get("/api/deals", params={"q": "Linked deal"}).json()["items"][0][
            "main_contact_archived_at"
        ]
        is not None
    )
    client.post(f"/api/organizations/{org['id']}/archive")
    assert (
        client.get("/api/deals", params={"q": "Linked deal"}).json()["items"][0][
            "organization_archived_at"
        ]
        is not None
    )
    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert (
        detail["contacts"][0]["archived_at"] is not None
        and detail["deals"][0]["id"] == deal["id"]
    )
