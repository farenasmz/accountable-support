def new_ticket(client, assignee_id=None):
    contact = client.get("/api/meta").json()["organizations"][0]["contacts"][0]
    body = {"subject": "Printer jam", "contact_id": contact["id"], "message": "It jams.", "assignee_id": assignee_id}
    return client.post("/api/tickets", json=body).json()


def team(client):
    return client.get("/api/meta").json()["team"]


def test_detail_has_the_conversation_oldest_first(client):
    ticket = client.get("/api/tickets/1001").json()
    timeline = ticket["timeline"]
    assert len(timeline) >= 2
    assert [i["created_at"] for i in timeline] == sorted(i["created_at"] for i in timeline)
    assert timeline[0]["type"] == "message" and timeline[0]["kind"] == "customer"
    assert {i["type"] for i in timeline} <= {"message", "event"}


def test_unknown_ticket_is_404(client):
    assert client.get("/api/tickets/99999").status_code == 404
    assert client.post("/api/tickets/99999/messages", json={"kind": "note", "body": "x"}).status_code == 404
    assert client.patch("/api/tickets/99999", json={"status": "Open"}).status_code == 404


def test_first_reply_sets_first_answered_but_a_note_does_not(client):
    maya = team(client)[0]
    ticket = new_ticket(client, maya["id"])
    assert ticket["first_answered_at"] is None
    noted = client.post(f"/api/tickets/{ticket['id']}/messages", json={"kind": "note", "body": "Checking."}).json()
    assert noted["first_answered_at"] is None
    replied = client.post(f"/api/tickets/{ticket['id']}/messages", json={"kind": "reply", "body": "On it."}).json()
    first = replied["first_answered_at"]
    assert first is not None
    again = client.post(f"/api/tickets/{ticket['id']}/messages", json={"kind": "reply", "body": "Done."}).json()
    assert again["first_answered_at"] == first


def test_replies_and_notes_are_written_as_the_assignee(client):
    maya = team(client)[0]
    ticket = new_ticket(client, maya["id"])
    detail = client.post(f"/api/tickets/{ticket['id']}/messages", json={"kind": "note", "body": "Hi"}).json()
    assert detail["timeline"][-1]["author"] == maya["name"]
    customer = client.post(f"/api/tickets/{ticket['id']}/messages", json={"kind": "customer", "body": "Thanks"}).json()
    assert customer["timeline"][-1]["kind"] == "customer" and customer["timeline"][-1]["author"] is None
    assert customer["first_answered_at"] is None


def test_message_validation(client):
    ticket = new_ticket(client)
    url = f"/api/tickets/{ticket['id']}/messages"
    assert client.post(url, json={"kind": "note", "body": "   "}).status_code == 422
    assert client.post(url, json={"kind": "shout", "body": "hi"}).status_code == 422


def test_changes_are_saved_and_logged(client):
    maya, tom = team(client)[0], team(client)[1]
    ticket = new_ticket(client, maya["id"])
    url = f"/api/tickets/{ticket['id']}"
    detail = client.patch(url, json={"status": "Open", "priority": "Urgent", "assignee_id": tom["id"]}).json()
    assert (detail["status"], detail["priority"], detail["assignee"]["id"]) == ("Open", "Urgent", tom["id"])
    events = [i for i in detail["timeline"] if i["type"] == "event"]
    assert {(e["field"], e["old_value"], e["new_value"]) for e in events} == {
        ("status", "New", "Open"),
        ("priority", "Normal", "Urgent"),
        ("assignee", maya["name"], tom["name"]),
    }
    # Still there on a fresh read.
    assert client.get(url).json()["priority"] == "Urgent"
    # No change, no new entries.
    again = client.patch(url, json={"status": "Open"}).json()
    assert len([i for i in again["timeline"] if i["type"] == "event"]) == 3


def test_unassigning(client):
    maya = team(client)[0]
    ticket = new_ticket(client, maya["id"])
    detail = client.patch(f"/api/tickets/{ticket['id']}", json={"assignee_id": None}).json()
    assert detail["assignee"] is None
    event = detail["timeline"][-1]
    assert (event["field"], event["old_value"], event["new_value"]) == ("assignee", maya["name"], None)


def test_solving_sets_solved_at_and_reopening_clears_it(client):
    ticket = new_ticket(client)
    url = f"/api/tickets/{ticket['id']}"
    solved = client.patch(url, json={"status": "Solved"}).json()
    assert solved["solved_at"] is not None
    reopened = client.patch(url, json={"status": "Open"}).json()
    assert reopened["solved_at"] is None


def test_change_validation(client):
    ticket = new_ticket(client)
    url = f"/api/tickets/{ticket['id']}"
    assert client.patch(url, json={"status": "Done"}).status_code == 422
    assert client.patch(url, json={"priority": "Huge"}).status_code == 422
    assert client.patch(url, json={"assignee_id": 9999}).status_code == 422
