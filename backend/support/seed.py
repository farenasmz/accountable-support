"""Builds the sample data. Every date is relative to now, so a fresh copy always looks current.

Run with `npm run seed`, or let the backend call seed_database() when the database is empty.
"""

import random
import sys
from datetime import datetime, timedelta, timezone

from sqlalchemy import Engine, insert, select

from . import sample_data as sd
from .constants import PRIORITIES
from .db import db_path, make_engine
from .schema import (
    articles,
    contacts,
    metadata,
    organizations,
    ratings,
    team_members,
    ticket_articles,
    ticket_events,
    ticket_messages,
    tickets,
)

FIRST_TICKET_NUMBER = 1001
TICKET_COUNT = 150
DAYS_OF_HISTORY = 90

# Hours to first reply and to solving, by priority.
REPLY_HOURS = {"Urgent": 1, "High": 4, "Normal": 8, "Low": 24}
SOLVE_HOURS = {"Urgent": 4, "High": 24, "Normal": 72, "Low": 168}

# Tickets placed on purpose so the SLA features have close calls and breaches to show.
# (hours since created, priority, state)
DELIBERATE = [
    (0.8, "Urgent", "unanswered"),
    (3.5, "High", "unanswered"),
    (6.0, "High", "unanswered"),
    (7.0, "Normal", "unanswered"),
    (30.0, "Low", "unanswered"),
    (3.4, "Urgent", "open"),
    (9.0, "Urgent", "open"),
    (40.0, "High", "open"),
    (66.0, "Normal", "open"),
    (100.0, "Normal", "waiting"),
]


def iso(moment: datetime) -> str:
    return moment.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def first_name(full_name: str) -> str:
    parts = [p for p in full_name.split() if not p.endswith(".")]
    return parts[0]


def pick_weighted(rng: random.Random, options: list[tuple[str, int]]) -> str:
    return rng.choices([o for o, _ in options], weights=[w for _, w in options])[0]


def random_state(rng: random.Random, age_hours: float) -> str:
    """The state a ticket of this age has reached: unanswered, waiting, open or solved."""
    days = age_hours / 24
    if days < 1:
        weights = [("unanswered", 40), ("open", 35), ("waiting", 15), ("solved", 10)]
    elif days < 7:
        weights = [("unanswered", 6), ("open", 40), ("waiting", 24), ("solved", 30)]
    elif days < 21:
        weights = [("open", 15), ("waiting", 12), ("solved", 73)]
    else:
        weights = [("waiting", 2), ("open", 1), ("solved", 97)]
    return pick_weighted(rng, weights)


def seed_database(engine: Engine, now: datetime | None = None, rng_seed: int = 7) -> None:
    """Replace everything in the database with the sample data."""
    now = (now or datetime.now(timezone.utc)).replace(microsecond=0)
    rng = random.Random(rng_seed)
    metadata.drop_all(engine)
    metadata.create_all(engine)

    team = [
        {"id": i + 1, "name": name, "email": email}
        for i, (name, email) in enumerate(sd.TEAM)
    ]
    organization_rows, contact_rows = [], []
    for org_id, (org, industry, main, job, domain) in enumerate(sd.CUSTOMERS, start=1):
        organization_rows.append({"id": org_id, "name": org, "industry": industry})
        people = [(main, job, 1)] + [(n, j, 0) for n, j in sd.EXTRA_CONTACTS.get(org, [])]
        for name, title, is_main in people:
            slug = ".".join(
                part.lower().replace("ó", "o").replace("á", "a")
                for part in name.replace("Dr. ", "").split()
            )
            contact_rows.append({
                "id": len(contact_rows) + 1,
                "organization_id": org_id,
                "name": name,
                "email": f"{slug}@{domain}.example",
                "job_title": title,
                "is_main": is_main,
            })
    contacts_by_org: dict[int, list[dict]] = {}
    for c in contact_rows:
        contacts_by_org.setdefault(c["organization_id"], []).append(c)

    article_rows = []
    for i, (title, category, body) in enumerate(sd.ARTICLES, start=1):
        created = now - timedelta(days=rng.randint(60, 200))
        updated = created + timedelta(days=rng.randint(0, 50))
        article_rows.append({
            "id": i, "title": title, "category": category, "body": body,
            "created_at": iso(created), "updated_at": iso(min(updated, now)),
        })

    # Decide when each ticket was created and what state it is in.
    specs = []
    for hours, priority, state in DELIBERATE:
        specs.append({"age": hours, "priority": priority, "state": state})
    while len(specs) < TICKET_COUNT:
        age = DAYS_OF_HISTORY * 24 * rng.random() ** 1.15
        age = max(age, 1.5)
        specs.append({
            "age": age,
            "priority": pick_weighted(rng, [("Low", 25), ("Normal", 45), ("High", 22), ("Urgent", 8)]),
            "state": random_state(rng, age),
        })
    specs.sort(key=lambda s: -s["age"])  # oldest first, so ticket numbers rise over time

    templates = list(range(len(sd.TEMPLATES)))
    rng.shuffle(templates)

    ticket_rows, message_rows, event_rows, link_rows, rating_rows = [], [], [], [], []

    def message(ticket_id, kind, author_id, body, when):
        message_rows.append({
            "ticket_id": ticket_id, "kind": kind, "author_id": author_id,
            "body": body, "created_at": iso(when),
        })

    def event(ticket_id, field, old, new, actor_id, when):
        event_rows.append({
            "ticket_id": ticket_id, "field": field, "old_value": old,
            "new_value": new, "actor_id": actor_id, "created_at": iso(when),
        })

    for index, spec in enumerate(specs):
        ticket_id = FIRST_TICKET_NUMBER + index
        template = sd.TEMPLATES[templates[index % len(templates)]]
        subject, first_msg, reply, answer, solution, article_index, _usual = template
        priority = spec["priority"]
        created = now - timedelta(hours=spec["age"])
        org_id = rng.randint(1, len(organization_rows))
        people = contacts_by_org[org_id]
        contact = people[0] if rng.random() < 0.55 else rng.choice(people)
        state = spec["state"]

        # Times of the first reply and of solving.
        first_answered = solved = None
        if state != "unanswered":
            slow = rng.random() < 0.12
            fraction = rng.uniform(1.05, 2.2) if slow else rng.uniform(0.08, 0.95)
            first_answered = created + timedelta(hours=REPLY_HOURS[priority] * fraction)
            if first_answered > now - timedelta(minutes=10):
                first_answered = now - timedelta(minutes=rng.randint(10, 40))
            if first_answered <= created:
                first_answered = created + timedelta(minutes=10)
        if state == "solved":
            slow = rng.random() < 0.12
            fraction = rng.uniform(1.05, 1.8) if slow else rng.uniform(0.1, 0.95)
            solved = created + timedelta(hours=SOLVE_HOURS[priority] * fraction)
            solved = max(solved, first_answered + timedelta(minutes=20))
            if solved > now - timedelta(minutes=5):
                state, solved = "open", None

        assignee = None
        if state != "unanswered" or rng.random() < 0.5:
            assignee = rng.choice(team)
        status = {
            "unanswered": "New", "waiting": "Waiting on customer",
            "open": "Open", "solved": "Solved",
        }[state]
        aid = assignee["id"] if assignee else None
        agent_first = first_name(assignee["name"]) if assignee else None
        customer_first = first_name(contact["name"])

        # The conversation and the changes, in time order.
        message(ticket_id, "customer", None, f"Hi,\n\n{first_msg}\n\nThanks,\n{customer_first}", created)
        if assignee:
            event(ticket_id, "assignee", None, assignee["name"], aid, created + timedelta(minutes=rng.randint(2, 20)))
        if rng.random() < 0.1:
            lower = PRIORITIES[max(PRIORITIES.index(priority) - 1, 0)]
            event(ticket_id, "priority", lower if lower != priority else "Normal", priority, aid,
                  created + timedelta(minutes=rng.randint(5, 60)))
        if first_answered:
            message(ticket_id, "reply", aid, f"Hi {customer_first},\n\n{reply}\n\nBest wishes,\n{agent_first}", first_answered)
            event(ticket_id, "status", "New", "Waiting on customer", aid, first_answered)
            end = solved or now
            answered_at = first_answered + (end - first_answered) * rng.uniform(0.15, 0.5)
            if state != "waiting":
                message(ticket_id, "customer", None, f"{answer}\n\n{customer_first}", answered_at)
                event(ticket_id, "status", "Waiting on customer", "Open", None, answered_at)
                if rng.random() < 0.5:
                    message(ticket_id, "note", aid, rng.choice(sd.INTERNAL_NOTES), answered_at + timedelta(minutes=rng.randint(5, 90)))
            if state == "open" and (now - answered_at).total_seconds() > 86400 and rng.random() < 0.5:
                later = answered_at + (now - answered_at) * rng.uniform(0.3, 0.7)
                message(ticket_id, "customer", None, rng.choice(sd.CUSTOMER_FOLLOW_UPS), later)
                message(ticket_id, "reply", aid, f"Hi {customer_first},\n\n{rng.choice(sd.TEAM_FOLLOW_UPS)}\n\n{agent_first}", later + timedelta(hours=rng.randint(1, 5)))
        if solved:
            message(ticket_id, "reply", aid, f"Hi {customer_first},\n\n{solution}\n\nI am marking this as solved. Reply if anything comes back.\n\n{agent_first}", solved)
            event(ticket_id, "status", "Open", "Solved", aid, solved)
            if rng.random() < 0.8:
                score = int(pick_weighted(rng, [("5", 45), ("4", 30), ("3", 12), ("2", 8), ("1", 5)]))
                when = min(solved + timedelta(hours=rng.uniform(1, 48)), now - timedelta(minutes=1))
                comment = rng.choice(sd.RATING_COMMENTS[score]) if rng.random() < 0.6 else None
                rating_rows.append({"ticket_id": ticket_id, "rating": score, "comment": comment, "created_at": iso(when)})

        if article_index is not None and rng.random() < 0.45:
            link_rows.append({"ticket_id": ticket_id, "article_id": article_index + 1})

        ticket_rows.append({
            "id": ticket_id, "subject": subject, "contact_id": contact["id"],
            "priority": priority, "status": status, "assignee_id": aid,
            "created_at": iso(created),
            "first_answered_at": iso(first_answered) if first_answered else None,
            "solved_at": iso(solved) if solved else None,
        })

    message_rows.sort(key=lambda m: (m["ticket_id"], m["created_at"]))
    event_rows.sort(key=lambda e: (e["ticket_id"], e["created_at"]))
    with engine.begin() as conn:
        conn.execute(insert(team_members), team)
        conn.execute(insert(organizations), organization_rows)
        conn.execute(insert(contacts), contact_rows)
        conn.execute(insert(articles), article_rows)
        conn.execute(insert(tickets), ticket_rows)
        conn.execute(insert(ticket_messages), message_rows)
        conn.execute(insert(ticket_events), event_rows)
        conn.execute(insert(ticket_articles), link_rows)
        conn.execute(insert(ratings), rating_rows)


def database_is_empty(engine: Engine) -> bool:
    metadata.create_all(engine)
    with engine.connect() as conn:
        return conn.execute(select(tickets.c.id).limit(1)).first() is None


def main() -> None:
    path = db_path()
    seed_database(make_engine(path))
    print(f"Sample data loaded into {path}", file=sys.stderr)


if __name__ == "__main__":
    main()
