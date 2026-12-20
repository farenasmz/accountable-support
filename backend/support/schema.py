"""The database tables. Timestamps are ISO 8601 strings in UTC, such as 2026-03-01T09:30:00Z."""

from sqlalchemy import (
    Column,
    ForeignKey,
    Integer,
    MetaData,
    PrimaryKeyConstraint,
    Table,
    Text,
)

metadata = MetaData()

team_members = Table(
    "team_members",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("email", Text, nullable=False),
)

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False, unique=True),
    Column("industry", Text, nullable=False),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("organization_id", ForeignKey("organizations.id"), nullable=False),
    Column("name", Text, nullable=False),
    Column("email", Text, nullable=False),
    Column("job_title", Text, nullable=False),
    Column("is_main", Integer, nullable=False, default=0),
)

# A ticket's id is its ticket number.
tickets = Table(
    "tickets",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("subject", Text, nullable=False),
    Column("contact_id", ForeignKey("contacts.id"), nullable=False),
    Column("priority", Text, nullable=False),
    Column("status", Text, nullable=False),
    Column("assignee_id", ForeignKey("team_members.id")),
    Column("created_at", Text, nullable=False),
    Column("first_answered_at", Text),
    Column("solved_at", Text),
)

# The conversation. kind is "customer" (from the customer), "reply" (from the
# team to the customer) or "note" (internal). author_id is set for team members.
ticket_messages = Table(
    "ticket_messages",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("ticket_id", ForeignKey("tickets.id"), nullable=False, index=True),
    Column("kind", Text, nullable=False),
    Column("author_id", ForeignKey("team_members.id")),
    Column("body", Text, nullable=False),
    Column("created_at", Text, nullable=False),
)

# Changes to a ticket's status, priority or assignee. field is "status",
# "priority" or "assignee"; assignee values are member names.
ticket_events = Table(
    "ticket_events",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("ticket_id", ForeignKey("tickets.id"), nullable=False, index=True),
    Column("field", Text, nullable=False),
    Column("old_value", Text),
    Column("new_value", Text),
    Column("actor_id", ForeignKey("team_members.id")),
    Column("created_at", Text, nullable=False),
)

articles = Table(
    "articles",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("title", Text, nullable=False),
    Column("category", Text, nullable=False),
    Column("body", Text, nullable=False),
    Column("created_at", Text, nullable=False),
    Column("updated_at", Text, nullable=False),
)

ticket_articles = Table(
    "ticket_articles",
    metadata,
    Column("ticket_id", ForeignKey("tickets.id"), nullable=False),
    Column("article_id", ForeignKey("articles.id"), nullable=False),
    PrimaryKeyConstraint("ticket_id", "article_id"),
)

ratings = Table(
    "ratings",
    metadata,
    Column("ticket_id", ForeignKey("tickets.id"), primary_key=True),
    Column("rating", Integer, nullable=False),
    Column("comment", Text),
    Column("created_at", Text, nullable=False),
)
