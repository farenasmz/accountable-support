def test_list_has_seeded_articles_with_categories_and_counts(client):
    body = client.get("/api/articles").json()
    assert body["total"] == len(body["articles"]) >= 15
    assert body["categories"] == sorted(set(body["categories"]), key=str.lower)
    assert {"id", "title", "category", "snippet", "ticket_count"} <= body["articles"][0].keys()
    assert sum(a["ticket_count"] for a in body["articles"]) > 0


def test_search_matches_title_and_body_and_all_words(client):
    password = client.get("/api/articles", params={"q": "password"}).json()["articles"]
    assert password and len(password) < client.get("/api/articles").json()["total"]
    assert client.get("/api/articles", params={"q": "zzzz-nothing"}).json()["total"] == 0
    both = client.get("/api/articles", params={"q": "reset password"}).json()["articles"]
    assert len(both) <= len(password)
    first = client.get("/api/articles").json()["articles"][0]
    by_title = client.get("/api/articles", params={"q": first["title"].upper()}).json()["articles"]
    assert first["id"] in [a["id"] for a in by_title]


def test_filter_by_category(client):
    category = client.get("/api/articles").json()["categories"][0]
    found = client.get("/api/articles", params={"category": category}).json()["articles"]
    assert found and {a["category"] for a in found} == {category}


def test_article_detail_lists_linked_tickets(client):
    listing = client.get("/api/articles").json()["articles"]
    linked = next(a for a in listing if a["ticket_count"] > 0)
    detail = client.get(f"/api/articles/{linked['id']}").json()
    assert detail["body"] and len(detail["tickets"]) == linked["ticket_count"]
    assert {"id", "subject", "status", "priority", "organization"} <= detail["tickets"][0].keys()
    assert client.get("/api/articles/99999").status_code == 404


def test_create_and_edit_an_article(client):
    created = client.post("/api/articles", json={"title": " Backing up a laptop ", "category": "Devices", "body": "Use the backup tool."})
    assert created.status_code == 201
    article = created.json()
    assert article["title"] == "Backing up a laptop" and article["tickets"] == []
    edited = client.put(f"/api/articles/{article['id']}", json={"title": "Backing up a laptop", "category": "Devices", "body": "Plug in the drive first."})
    assert edited.json()["body"] == "Plug in the drive first."
    assert edited.json()["updated_at"] >= article["updated_at"]
    assert client.get(f"/api/articles/{article['id']}").json()["body"] == "Plug in the drive first."
    assert client.get("/api/articles", params={"q": "drive first"}).json()["total"] == 1


def test_article_needs_title_category_and_body(client):
    bad = client.post("/api/articles", json={"title": " ", "category": "Devices", "body": "x"})
    assert bad.status_code == 422
    assert client.put("/api/articles/99999", json={"title": "a", "category": "b", "body": "c"}).status_code == 404


def test_link_and_unlink_an_article(client):
    article_id = client.get("/api/articles").json()["articles"][0]["id"]
    ticket_id = 1001
    client.delete(f"/api/tickets/{ticket_id}/articles/{article_id}")
    linked = client.put(f"/api/tickets/{ticket_id}/articles/{article_id}")
    assert linked.status_code == 200 and article_id in [a["id"] for a in linked.json()["articles"]]
    # Linking again changes nothing.
    again = client.put(f"/api/tickets/{ticket_id}/articles/{article_id}").json()["articles"]
    assert [a["id"] for a in again].count(article_id) == 1
    assert ticket_id in [t["id"] for t in client.get(f"/api/articles/{article_id}").json()["tickets"]]
    unlinked = client.delete(f"/api/tickets/{ticket_id}/articles/{article_id}").json()["articles"]
    assert article_id not in [a["id"] for a in unlinked]
    assert ticket_id not in [t["id"] for t in client.get(f"/api/articles/{article_id}").json()["tickets"]]


def test_link_unknown_ticket_or_article(client):
    assert client.put("/api/tickets/99999/articles/1").status_code == 404
    assert client.put("/api/tickets/1001/articles/99999").status_code == 404
    assert client.get("/api/tickets/99999/articles").status_code == 404
