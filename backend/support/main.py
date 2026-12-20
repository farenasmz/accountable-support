from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import Engine, case, func, insert, or_, select

from .articles import router as articles_router
from .constants import PRIORITIES, STATUSES
from .dashboard import build_dashboard
from .db import make_engine
from .schema import contacts, organizations, ratings, team_members, ticket_messages, tickets
from .seed import database_is_empty, seed_database
from .sla import sla_for

PRIORITY_RANK = case({p: i for i, p in enumerate(PRIORITIES)}, value=tickets.c.priority)
STATUS_RANK = case({s: i for i, s in enumerate(STATUSES)}, value=tickets.c.status)

SORTS = {
    "number": tickets.c.id,
    "subject": func.lower(tickets.c.subject),
    "customer": func.lower(contacts.c.name),
    "organization": func.lower(organizations.c.name),
    "priority": PRIORITY_RANK,
    "status": STATUS_RANK,
    "assignee": func.lower(func.coalesce(team_members.c.name, "")),
    "created": tickets.c.created_at,
    "rating": func.coalesce(ratings.c.rating, 0),
}


class NewTicket(BaseModel):
    subject: str
    contact_id: int
    priority: str = "Normal"
    assignee_id: int | None = None
    message: str

    @field_validator("subject", "message")
    @classmethod
    def not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be empty")
        return value

    @field_validator("priority")
    @classmethod
    def known_priority(cls, value: str) -> str:
        if value not in PRIORITIES:
            raise ValueError(f"must be one of {', '.join(PRIORITIES)}")
        return value


class NewRating(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str | None = None

    @field_validator("comment")
    @classmethod
    def tidy_comment(cls, value: str | None) -> str | None:
        value = (value or "").strip()
        return value or None


def ticket_query():
    """Tickets joined to their customer, organization and assignee."""
    return (
        select(
            tickets,
            contacts.c.name.label("contact_name"),
            organizations.c.id.label("organization_id"),
            organizations.c.name.label("organization_name"),
            team_members.c.name.label("assignee_name"),
            ratings.c.rating.label("rating"),
            ratings.c.comment.label("rating_comment"),
            ratings.c.created_at.label("rated_at"),
        )
        .select_from(
            tickets.join(contacts, tickets.c.contact_id == contacts.c.id)
            .join(organizations, contacts.c.organization_id == organizations.c.id)
            .outerjoin(team_members, tickets.c.assignee_id == team_members.c.id)
            .outerjoin(ratings, ratings.c.ticket_id == tickets.c.id)
        )
    )


def ticket_json(row, now: datetime) -> dict:
    return {
        "id": row.id,
        "subject": row.subject,
        "status": row.status,
        "priority": row.priority,
        "created_at": row.created_at,
        "first_answered_at": row.first_answered_at,
        "solved_at": row.solved_at,
        "sla": sla_for(row.priority, row.created_at, row.first_answered_at, row.solved_at, now),
        "contact": {"id": row.contact_id, "name": row.contact_name},
        "organization": {"id": row.organization_id, "name": row.organization_name},
        "assignee": (
            {"id": row.assignee_id, "name": row.assignee_name} if row.assignee_id else None
        ),
        "rating": (
            {"score": row.rating, "comment": row.rating_comment, "created_at": row.rated_at}
            if row.rating is not None
            else None
        ),
    }


def create_app(engine: Engine | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.engine = engine or make_engine()
        if database_is_empty(app.state.engine):
            seed_database(app.state.engine)
        yield

    app = FastAPI(title="Accountable Support", lifespan=lifespan)
    app.include_router(articles_router)

    @app.get("/api/health")
    def health():
        return {"ok": True}

    @app.get("/api/dashboard")
    def dashboard():
        return build_dashboard(app.state.engine)

    @app.get("/api/meta")
    def meta():
        """Everything the filters and the new ticket form need."""
        with app.state.engine.connect() as conn:
            team = conn.execute(select(team_members).order_by(team_members.c.name)).all()
            orgs = conn.execute(select(organizations).order_by(func.lower(organizations.c.name))).all()
            people = conn.execute(
                select(contacts).order_by(contacts.c.organization_id, contacts.c.is_main.desc(), contacts.c.name)
            ).all()
        return {
            "statuses": STATUSES,
            "priorities": PRIORITIES,
            "team": [{"id": m.id, "name": m.name} for m in team],
            "organizations": [
                {
                    "id": o.id,
                    "name": o.name,
                    "industry": o.industry,
                    "contacts": [
                        {"id": c.id, "name": c.name, "job_title": c.job_title}
                        for c in people
                        if c.organization_id == o.id
                    ],
                }
                for o in orgs
            ],
        }

    @app.get("/api/tickets")
    def list_tickets(
        q: str = "",
        status: list[str] = Query(default=[]),
        priority: list[str] = Query(default=[]),
        organization_id: int | None = None,
        assignee: str = "",
        sla: str = "",
        sort: str = "created",
        order: str = "desc",
    ):
        """assignee is a team member's id, or "none" for unassigned tickets. sla=breached keeps tickets past a target."""
        if sla not in ("", "breached"):
            raise HTTPException(422, "sla must be breached")
        if sort not in SORTS:
            raise HTTPException(422, f"sort must be one of {', '.join(SORTS)}")
        if order not in ("asc", "desc"):
            raise HTTPException(422, "order must be asc or desc")
        query = ticket_query()
        text = q.strip()
        if text:
            like = f"%{text.replace('%', '').replace('_', '')}%"
            conditions = [
                tickets.c.subject.like(like),
                contacts.c.name.like(like),
                organizations.c.name.like(like),
            ]
            if text.lstrip("#").isdigit():
                conditions.append(tickets.c.id == int(text.lstrip("#")))
            query = query.where(or_(*conditions))
        if status:
            query = query.where(tickets.c.status.in_(status))
        if priority:
            query = query.where(tickets.c.priority.in_(priority))
        if organization_id is not None:
            query = query.where(organizations.c.id == organization_id)
        if assignee == "none":
            query = query.where(tickets.c.assignee_id.is_(None))
        elif assignee:
            if not assignee.isdigit():
                raise HTTPException(422, "assignee must be a team member id or none")
            query = query.where(tickets.c.assignee_id == int(assignee))
        column = SORTS[sort]
        # The ticket number breaks ties so the order is stable.
        query = query.order_by(column.desc() if order == "desc" else column.asc(), tickets.c.id.desc())
        with app.state.engine.connect() as conn:
            rows = conn.execute(query).all()
        now = datetime.now(timezone.utc)
        result = [ticket_json(r, now) for r in rows]
        if sla == "breached":
            result = [t for t in result if t["sla"]["breached"]]
        return {"tickets": result, "total": len(result)}

    @app.get("/api/tickets/{ticket_id}")
    def get_ticket(ticket_id: int):
        with app.state.engine.connect() as conn:
            row = conn.execute(ticket_query().where(tickets.c.id == ticket_id)).first()
        if row is None:
            raise HTTPException(404, "Ticket not found")
        return ticket_json(row, datetime.now(timezone.utc))

    @app.get("/api/satisfaction/{ticket_id}")
    def get_satisfaction(ticket_id: int):
        """What the customer's satisfaction page shows. Only solved tickets can be rated."""
        with app.state.engine.connect() as conn:
            row = conn.execute(ticket_query().where(tickets.c.id == ticket_id)).first()
        if row is None or row.status != "Solved":
            raise HTTPException(404, "Ticket not found")
        data = ticket_json(row, datetime.now(timezone.utc))
        return {
            "id": data["id"],
            "subject": data["subject"],
            "contact_name": data["contact"]["name"],
            "assignee_name": data["assignee"]["name"] if data["assignee"] else None,
            "rating": data["rating"],
        }

    @app.post("/api/satisfaction/{ticket_id}", status_code=201)
    def rate_ticket(ticket_id: int, body: NewRating):
        now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        with app.state.engine.begin() as conn:
            row = conn.execute(ticket_query().where(tickets.c.id == ticket_id)).first()
            if row is None or row.status != "Solved":
                raise HTTPException(404, "Ticket not found")
            if row.rating is not None:
                raise HTTPException(409, "This ticket has already been rated")
            conn.execute(
                insert(ratings).values(
                    ticket_id=ticket_id, rating=body.rating, comment=body.comment, created_at=now
                )
            )
        return {"score": body.rating, "comment": body.comment, "created_at": now}

    @app.post("/api/tickets", status_code=201)
    def create_ticket(body: NewTicket):
        now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        with app.state.engine.begin() as conn:
            if conn.execute(select(contacts.c.id).where(contacts.c.id == body.contact_id)).first() is None:
                raise HTTPException(422, "Unknown customer")
            if body.assignee_id is not None and conn.execute(
                select(team_members.c.id).where(team_members.c.id == body.assignee_id)
            ).first() is None:
                raise HTTPException(422, "Unknown team member")
            ticket_id = conn.execute(
                insert(tickets).values(
                    subject=body.subject,
                    contact_id=body.contact_id,
                    priority=body.priority,
                    status="New",
                    assignee_id=body.assignee_id,
                    created_at=now,
                )
            ).inserted_primary_key[0]
            conn.execute(
                insert(ticket_messages).values(
                    ticket_id=ticket_id, kind="customer", body=body.message, created_at=now
                )
            )
            row = conn.execute(ticket_query().where(tickets.c.id == ticket_id)).first()
        return ticket_json(row, datetime.now(timezone.utc))

    return app


def get_app() -> FastAPI:
    return create_app()
