def ids(response):
    return [t["id"] for t in response.json()["tickets"]]


def test_list_returns_all_seeded_tickets_newest_first(client):
    body = client.get("/api/tickets").json()
    assert body["total"] == 150 == len(body["tickets"])
    created = [t["created_at"] for t in body["tickets"]]
    assert created == sorted(created, reverse=True)
    first = body["tickets"][0]
    assert {"id", "subject", "status", "priority", "contact", "organization", "assignee"} <= first.keys()


def test_meta_lists_team_organizations_and_contacts(client):
    meta = client.get("/api/meta").json()
    assert len(meta["team"]) == 4
    assert len(meta["organizations"]) == 24
    harbor = next(o for o in meta["organizations"] if o["name"] == "Harbor & Pine")
    assert harbor["contacts"][0]["name"] == "Sam Carter"
    assert meta["priorities"] == ["Low", "Normal", "High", "Urgent"]


def test_search_matches_subject_customer_and_organization(client):
    by_subject = client.get("/api/tickets", params={"q": "wifi"}).json()["tickets"]
    assert by_subject and all("wifi" in t["subject"].lower() for t in by_subject)
    by_customer = client.get("/api/tickets", params={"q": "sam carter"}).json()["tickets"]
    assert by_customer and all(t["contact"]["name"] == "Sam Carter" for t in by_customer)
    by_org = client.get("/api/tickets", params={"q": "Kestrel"}).json()["tickets"]
    assert by_org and all(t["organization"]["name"] == "Kestrel Freight" for t in by_org)
    assert client.get("/api/tickets", params={"q": "zzzz-nothing"}).json()["total"] == 0


def test_search_by_ticket_number(client):
    assert ids(client.get("/api/tickets", params={"q": "#1001"})) == [1001]


def test_filters(client):
    tickets = client.get("/api/tickets", params={"status": ["New", "Open"]}).json()["tickets"]
    assert tickets and {t["status"] for t in tickets} <= {"New", "Open"}
    tickets = client.get("/api/tickets", params={"priority": "Urgent"}).json()["tickets"]
    assert tickets and {t["priority"] for t in tickets} == {"Urgent"}
    org = client.get("/api/meta").json()["organizations"][0]
    tickets = client.get("/api/tickets", params={"organization_id": org["id"]}).json()["tickets"]
    assert {t["organization"]["id"] for t in tickets} == {org["id"]}
    member = client.get("/api/meta").json()["team"][0]
    tickets = client.get("/api/tickets", params={"assignee": member["id"]}).json()["tickets"]
    assert tickets and {t["assignee"]["id"] for t in tickets} == {member["id"]}
    tickets = client.get("/api/tickets", params={"assignee": "none"}).json()["tickets"]
    assert tickets and {t["assignee"] for t in tickets} == {None}


def test_filters_combine(client):
    both = client.get("/api/tickets", params={"status": "Solved", "priority": "High"}).json()["tickets"]
    assert both and all(t["status"] == "Solved" and t["priority"] == "High" for t in both)


def test_sort_by_priority_uses_priority_order_not_alphabet(client):
    asc = client.get("/api/tickets", params={"sort": "priority", "order": "asc"}).json()["tickets"]
    order = ["Low", "Normal", "High", "Urgent"]
    ranks = [order.index(t["priority"]) for t in asc]
    assert ranks == sorted(ranks)


def test_sort_by_number_and_customer(client):
    asc = ids(client.get("/api/tickets", params={"sort": "number", "order": "asc"}))
    assert asc == sorted(asc)
    names = [
        t["contact"]["name"].lower()
        for t in client.get("/api/tickets", params={"sort": "customer", "order": "asc"}).json()["tickets"]
    ]
    assert names == sorted(names)


def test_bad_sort_is_rejected(client):
    assert client.get("/api/tickets", params={"sort": "nope"}).status_code == 422
    assert client.get("/api/tickets", params={"order": "sideways"}).status_code == 422
    assert client.get("/api/tickets", params={"assignee": "abc"}).status_code == 422


def test_get_one_ticket(client):
    ticket = client.get("/api/tickets/1001").json()
    assert ticket["id"] == 1001
    assert client.get("/api/tickets/999999").status_code == 404


def test_create_ticket(client):
    meta = client.get("/api/meta").json()
    contact = meta["organizations"][0]["contacts"][0]
    response = client.post(
        "/api/tickets",
        json={
            "subject": "  Printer jammed  ",
            "contact_id": contact["id"],
            "priority": "High",
            "assignee_id": meta["team"][0]["id"],
            "message": "It makes a grinding noise.",
        },
    )
    assert response.status_code == 201
    ticket = response.json()
    assert ticket["id"] == 1151
    assert ticket["subject"] == "Printer jammed"
    assert ticket["status"] == "New"
    assert ticket["priority"] == "High"
    assert ticket["first_answered_at"] is None
    assert ticket["contact"]["name"] == contact["name"]
    assert ticket["assignee"]["id"] == meta["team"][0]["id"]
    assert client.get("/api/tickets/1151").json()["subject"] == "Printer jammed"
    assert client.get("/api/tickets").json()["total"] == 151


def test_create_ticket_without_assignee(client):
    contact_id = client.get("/api/meta").json()["organizations"][0]["contacts"][0]["id"]
    ticket = client.post(
        "/api/tickets",
        json={"subject": "Question", "contact_id": contact_id, "message": "Hello"},
    ).json()
    assert ticket["assignee"] is None
    assert ticket["priority"] == "Normal"


def test_create_ticket_validation(client):
    base = {"subject": "x", "contact_id": 1, "message": "y"}
    for change in (
        {"subject": "   "},
        {"message": ""},
        {"priority": "Critical"},
        {"contact_id": 99999},
        {"assignee_id": 99999},
    ):
        assert client.post("/api/tickets", json={**base, **change}).status_code == 422, change


def test_new_tickets_survive_a_restart(engine):
    from fastapi.testclient import TestClient

    from support.main import create_app

    with TestClient(create_app(engine)) as first:
        first.post("/api/tickets", json={"subject": "Keep me", "contact_id": 1, "message": "Hi"})
    with TestClient(create_app(engine)) as second:
        body = second.get("/api/tickets").json()
    assert body["total"] == 151
    assert "Keep me" in [t["subject"] for t in body["tickets"]]


def test_every_ticket_carries_its_targets(client):
    for ticket in client.get("/api/tickets").json()["tickets"]:
        sla = ticket["sla"]
        assert sla["first_reply"]["state"] in {"ok", "at_risk", "breached", "met", "missed"}
        assert sla["solve"]["state"] in {"ok", "at_risk", "breached", "met", "missed"}
    one = client.get("/api/tickets/1001").json()
    assert one["sla"]["first_reply"]["target_seconds"] > 0


def test_breached_filter_keeps_only_tickets_past_a_target(client):
    everything = client.get("/api/tickets").json()["tickets"]
    breached = client.get("/api/tickets", params={"sla": "breached"}).json()
    assert breached["total"] == len(breached["tickets"]) > 0
    assert all(t["sla"]["breached"] for t in breached["tickets"])
    assert breached["total"] == sum(t["sla"]["breached"] for t in everything)
    assert breached["total"] < len(everything)


def test_breached_filter_combines_with_other_filters(client):
    tickets = client.get("/api/tickets", params={"sla": "breached", "status": "Open"}).json()["tickets"]
    assert tickets and all(t["status"] == "Open" and t["sla"]["breached"] for t in tickets)


def test_unknown_sla_filter_is_rejected(client):
    assert client.get("/api/tickets", params={"sla": "soon"}).status_code == 422


def test_a_new_ticket_starts_with_a_full_clock(client):
    contact = client.get("/api/meta").json()["organizations"][0]["contacts"][0]["id"]
    ticket = client.post(
        "/api/tickets",
        json={"subject": "Printer jam", "contact_id": contact, "priority": "Urgent", "message": "Help"},
    ).json()
    assert ticket["sla"]["first_reply"]["state"] == "ok"
    assert 3500 < ticket["sla"]["first_reply"]["seconds_left"] <= 3600
    assert not ticket["sla"]["breached"]
