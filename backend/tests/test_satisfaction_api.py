import pytest


def solved_unrated(client):
    tickets = client.get("/api/tickets", params={"status": "Solved"}).json()["tickets"]
    return next(t for t in tickets if t["rating"] is None)


def test_tickets_carry_their_rating(client):
    tickets = client.get("/api/tickets").json()["tickets"]
    rated = [t for t in tickets if t["rating"]]
    assert rated
    assert all(t["status"] == "Solved" for t in rated)
    assert 1 <= rated[0]["rating"]["score"] <= 5
    assert client.get(f"/api/tickets/{rated[0]['id']}").json()["rating"] == rated[0]["rating"]


def test_rating_a_solved_ticket(client):
    ticket = solved_unrated(client)
    page = client.get(f"/api/satisfaction/{ticket['id']}").json()
    assert page["subject"] == ticket["subject"] and page["rating"] is None
    response = client.post(f"/api/satisfaction/{ticket['id']}", json={"rating": 4, "comment": "  Quick fix  "})
    assert response.status_code == 201
    saved = client.get(f"/api/tickets/{ticket['id']}").json()["rating"]
    assert saved["score"] == 4 and saved["comment"] == "Quick fix"


def test_a_ticket_can_only_be_rated_once(client):
    ticket = solved_unrated(client)
    assert client.post(f"/api/satisfaction/{ticket['id']}", json={"rating": 5}).status_code == 201
    assert client.post(f"/api/satisfaction/{ticket['id']}", json={"rating": 1}).status_code == 409


def test_unsolved_tickets_cannot_be_rated(client):
    open_ticket = client.get("/api/tickets", params={"status": "Open"}).json()["tickets"][0]
    assert client.get(f"/api/satisfaction/{open_ticket['id']}").status_code == 404
    assert client.post(f"/api/satisfaction/{open_ticket['id']}", json={"rating": 3}).status_code == 404


@pytest.mark.parametrize("body", [{"rating": 0}, {"rating": 6}, {}, {"rating": "x"}])
def test_rating_must_be_1_to_5(client, body):
    ticket = solved_unrated(client)
    assert client.post(f"/api/satisfaction/{ticket['id']}", json=body).status_code == 422


def test_sort_by_rating(client):
    tickets = client.get("/api/tickets", params={"sort": "rating", "order": "desc"}).json()["tickets"]
    scores = [t["rating"]["score"] if t["rating"] else 0 for t in tickets]
    assert scores == sorted(scores, reverse=True)
