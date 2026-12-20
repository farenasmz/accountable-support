from datetime import datetime, timezone

from sqlalchemy import select

from support.dashboard import SLA_HOURS, WEEKS, build_dashboard, is_breached
from support.schema import ratings, tickets


def test_dashboard_shape(client):
    body = client.get("/api/dashboard").json()
    assert len(body["weekly"]) == WEEKS
    assert [r["priority"] for r in body["response_times"]] == ["Low", "Normal", "High", "Urgent"]
    assert [r["priority"] for r in body["breaches"]] == ["Low", "Normal", "High", "Urgent"]


def test_weekly_volume_matches_the_tickets(client, engine):
    body = client.get("/api/dashboard").json()
    assert sum(w["tickets"] for w in body["weekly"]) == body["summary"]["total_tickets"] == 150


def test_medians_and_breaches_match_the_tickets(client, engine):
    body = client.get("/api/dashboard").json()
    now = datetime.strptime(body["generated_at"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    with engine.connect() as conn:
        rows = conn.execute(select(tickets)).all()
    for entry in body["breaches"]:
        reply_target, solve_target = SLA_HOURS[entry["priority"]]
        mine = [t for t in rows if t.priority == entry["priority"]]
        assert entry["first_reply"] == sum(
            is_breached(reply_target, t.created_at, t.first_answered_at, now) for t in mine
        )
        assert entry["solve"] == sum(is_breached(solve_target, t.created_at, t.solved_at, now) for t in mine)
    assert body["summary"]["breached_tickets"] > 0
    for entry in body["response_times"]:
        assert entry["median_first_reply_hours"] is not None


def test_average_rating_matches_the_ratings(client, engine):
    body = client.get("/api/dashboard").json()
    with engine.connect() as conn:
        scores = [r.rating for r in conn.execute(select(ratings)).all()]
    assert body["summary"]["rating_count"] == len(scores)
    assert body["summary"]["average_rating"] == round(sum(scores) / len(scores), 2)


def test_breach_rules():
    now = datetime(2026, 1, 2, 12, 0, tzinfo=timezone.utc)
    assert is_breached(1, "2026-01-02T09:00:00Z", None, now)
    assert not is_breached(4, "2026-01-02T09:00:00Z", None, now)
    assert is_breached(1, "2026-01-02T09:00:00Z", "2026-01-02T10:30:00Z", now)
    assert not is_breached(1, "2026-01-02T09:00:00Z", "2026-01-02T10:00:00Z", now)


def test_empty_database(engine):
    from support.schema import metadata

    metadata.create_all(engine)
    body = build_dashboard(engine)
    assert body["summary"]["total_tickets"] == 0
    assert body["summary"]["average_rating"] is None
