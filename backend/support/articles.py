"""The knowledge base: help articles, and the links between articles and tickets."""

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, field_validator
from sqlalchemy import delete, func, insert, or_, select, update
from sqlalchemy.exc import IntegrityError

from .schema import articles, contacts, organizations, ticket_articles, tickets

router = APIRouter(prefix="/api")

SNIPPET_LENGTH = 160


class ArticleIn(BaseModel):
    title: str
    category: str
    body: str

    @field_validator("title", "category", "body")
    @classmethod
    def not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be empty")
        return value


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def snippet(body: str) -> str:
    text = " ".join(body.split())
    return text if len(text) <= SNIPPET_LENGTH else text[:SNIPPET_LENGTH].rstrip() + "..."


def summary_json(row, ticket_count: int) -> dict:
    return {
        "id": row.id,
        "title": row.title,
        "category": row.category,
        "snippet": snippet(row.body),
        "updated_at": row.updated_at,
        "ticket_count": ticket_count,
    }


def ticket_counts(conn) -> dict[int, int]:
    rows = conn.execute(
        select(ticket_articles.c.article_id, func.count()).group_by(ticket_articles.c.article_id)
    ).all()
    return {article_id: count for article_id, count in rows}


def search_conditions(q: str):
    text = q.strip().replace("%", "").replace("_", "")
    if not text:
        return []
    # Every word has to appear in the title, the category or the body.
    return [
        or_(
            articles.c.title.like(f"%{word}%"),
            articles.c.category.like(f"%{word}%"),
            articles.c.body.like(f"%{word}%"),
        )
        for word in text.split()
    ]


def article_row(conn, article_id: int):
    row = conn.execute(select(articles).where(articles.c.id == article_id)).first()
    if row is None:
        raise HTTPException(404, "Article not found")
    return row


def article_json(row, linked: list[dict]) -> dict:
    return {
        "id": row.id,
        "title": row.title,
        "category": row.category,
        "body": row.body,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
        "tickets": linked,
    }


def linked_tickets(conn, article_id: int) -> list[dict]:
    rows = conn.execute(
        select(
            tickets.c.id,
            tickets.c.subject,
            tickets.c.status,
            tickets.c.priority,
            tickets.c.created_at,
            organizations.c.name.label("organization_name"),
        )
        .select_from(
            ticket_articles.join(tickets, ticket_articles.c.ticket_id == tickets.c.id)
            .join(contacts, tickets.c.contact_id == contacts.c.id)
            .join(organizations, contacts.c.organization_id == organizations.c.id)
        )
        .where(ticket_articles.c.article_id == article_id)
        .order_by(tickets.c.id.desc())
    ).all()
    return [
        {
            "id": r.id,
            "subject": r.subject,
            "status": r.status,
            "priority": r.priority,
            "created_at": r.created_at,
            "organization": {"name": r.organization_name},
        }
        for r in rows
    ]


@router.get("/articles")
def list_articles(request: Request, q: str = "", category: str = ""):
    query = select(articles).order_by(func.lower(articles.c.category), func.lower(articles.c.title))
    for condition in search_conditions(q):
        query = query.where(condition)
    if category:
        query = query.where(articles.c.category == category)
    with request.app.state.engine.connect() as conn:
        rows = conn.execute(query).all()
        counts = ticket_counts(conn)
        categories = conn.execute(
            select(articles.c.category).distinct().order_by(func.lower(articles.c.category))
        ).scalars().all()
    return {
        "articles": [summary_json(r, counts.get(r.id, 0)) for r in rows],
        "total": len(rows),
        "categories": categories,
    }


@router.get("/articles/{article_id}")
def get_article(request: Request, article_id: int):
    with request.app.state.engine.connect() as conn:
        row = article_row(conn, article_id)
        return article_json(row, linked_tickets(conn, article_id))


@router.post("/articles", status_code=201)
def create_article(request: Request, body: ArticleIn):
    now = now_iso()
    with request.app.state.engine.begin() as conn:
        article_id = conn.execute(
            insert(articles).values(
                title=body.title, category=body.category, body=body.body, created_at=now, updated_at=now
            )
        ).inserted_primary_key[0]
        return article_json(article_row(conn, article_id), [])


@router.put("/articles/{article_id}")
def update_article(request: Request, article_id: int, body: ArticleIn):
    with request.app.state.engine.begin() as conn:
        article_row(conn, article_id)
        conn.execute(
            update(articles)
            .where(articles.c.id == article_id)
            .values(title=body.title, category=body.category, body=body.body, updated_at=now_iso())
        )
        return article_json(article_row(conn, article_id), linked_tickets(conn, article_id))


def ticket_articles_json(conn, ticket_id: int) -> list[dict]:
    rows = conn.execute(
        select(articles.c.id, articles.c.title, articles.c.category, articles.c.body, articles.c.updated_at)
        .select_from(ticket_articles.join(articles, ticket_articles.c.article_id == articles.c.id))
        .where(ticket_articles.c.ticket_id == ticket_id)
        .order_by(func.lower(articles.c.title))
    ).all()
    return [
        {"id": r.id, "title": r.title, "category": r.category, "snippet": snippet(r.body), "updated_at": r.updated_at}
        for r in rows
    ]


def require_ticket(conn, ticket_id: int) -> None:
    if conn.execute(select(tickets.c.id).where(tickets.c.id == ticket_id)).first() is None:
        raise HTTPException(404, "Ticket not found")


@router.get("/tickets/{ticket_id}/articles")
def get_ticket_articles(request: Request, ticket_id: int):
    with request.app.state.engine.connect() as conn:
        require_ticket(conn, ticket_id)
        return {"articles": ticket_articles_json(conn, ticket_id)}


@router.put("/tickets/{ticket_id}/articles/{article_id}")
def link_article(request: Request, ticket_id: int, article_id: int):
    """Linking twice is fine: the article is linked either way."""
    with request.app.state.engine.begin() as conn:
        require_ticket(conn, ticket_id)
        article_row(conn, article_id)
        try:
            with conn.begin_nested():
                conn.execute(insert(ticket_articles).values(ticket_id=ticket_id, article_id=article_id))
        except IntegrityError:
            pass
        return {"articles": ticket_articles_json(conn, ticket_id)}


@router.delete("/tickets/{ticket_id}/articles/{article_id}")
def unlink_article(request: Request, ticket_id: int, article_id: int):
    with request.app.state.engine.begin() as conn:
        require_ticket(conn, ticket_id)
        conn.execute(
            delete(ticket_articles).where(
                ticket_articles.c.ticket_id == ticket_id, ticket_articles.c.article_id == article_id
            )
        )
        return {"articles": ticket_articles_json(conn, ticket_id)}
