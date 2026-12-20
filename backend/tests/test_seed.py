from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select

from support import sample_data
from support.constants import PRIORITIES, STATUSES
from support.schema import articles, organizations, ratings, ticket_articles, ticket_events, ticket_messages, tickets
from support.seed import seed_database


def test_seed_fills_every_table(engine):
    seed_database(engine)
    with engine.connect() as conn:
        def count(table):
            return conn.execute(select(func.count()).select_from(table)).scalar_one()

        assert count(tickets) == 150
        assert count(organizations) == len(sample_data.CUSTOMERS) == 24
        assert count(articles) == 15
        assert count(ticket_messages) > 300
        assert count(ticket_events) > 150
        assert count(ticket_articles) > 20
        assert count(ratings) > 50


def test_tickets_cover_every_status_and_priority(engine):
    seed_database(engine)
    with engine.connect() as conn:
        statuses = {r[0] for r in conn.execute(select(tickets.c.status))}
        priorities = {r[0] for r in conn.execute(select(tickets.c.priority))}
    assert statuses == set(STATUSES)
    assert priorities == set(PRIORITIES)


def test_dates_are_relative_to_now(engine):
    now = datetime(2030, 1, 15, 12, 0, tzinfo=timezone.utc)
    seed_database(engine, now=now)
    with engine.connect() as conn:
        newest, oldest = conn.execute(
            select(func.max(tickets.c.created_at), func.min(tickets.c.created_at))
        ).one()
    assert newest <= "2030-01-15T12:00:00Z"
    assert datetime.fromisoformat(oldest.replace("Z", "+00:00")) > now - timedelta(days=91)


def test_ticket_times_are_consistent(engine):
    seed_database(engine)
    with engine.connect() as conn:
        rows = conn.execute(select(tickets)).all()
    for t in rows:
        if t.first_answered_at:
            assert t.first_answered_at > t.created_at
        if t.solved_at:
            assert t.solved_at > t.first_answered_at
        assert (t.status == "Solved") == (t.solved_at is not None)
        assert (t.status == "New") == (t.first_answered_at is None)


def test_ratings_only_on_solved_tickets(engine):
    seed_database(engine)
    with engine.connect() as conn:
        statuses = {
            r[0]
            for r in conn.execute(
                select(tickets.c.status).join(ratings, ratings.c.ticket_id == tickets.c.id)
            )
        }
    assert statuses == {"Solved"}


def test_seeding_again_resets_the_data(engine):
    seed_database(engine)
    with engine.begin() as conn:
        conn.execute(tickets.update().where(tickets.c.id == 1001).values(subject="Changed"))
    seed_database(engine)
    with engine.connect() as conn:
        subject = conn.execute(select(tickets.c.subject).where(tickets.c.id == 1001)).scalar_one()
    assert subject != "Changed"
