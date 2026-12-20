"""Figures for the dashboard, worked out from the tickets and ratings in the database."""

from datetime import datetime, timedelta, timezone
from statistics import median

from sqlalchemy import Engine, select

from .constants import PRIORITIES
from .schema import ratings, tickets

WEEKS = 13

# Hours allowed for the first reply and for solving, by priority. The clocks run
# in calendar hours from when the ticket was created.
SLA_HOURS = {
    "Urgent": (1, 4),
    "High": (4, 24),
    "Normal": (8, 72),
    "Low": (24, 168),
}


def parse(value: str) -> datetime:
    return datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)


def week_start(moment: datetime) -> datetime:
    """Midnight UTC on the Monday of the week the moment falls in."""
    day = moment.replace(hour=0, minute=0, second=0, microsecond=0)
    return day - timedelta(days=day.weekday())


def hours_between(start: str, end: str) -> float:
    return (parse(end) - parse(start)).total_seconds() / 3600


def is_breached(target_hours: int, created_at: str, finished_at: str | None, now: datetime) -> bool:
    """A target is breached when it was finished late, or is still open and past due."""
    if finished_at is not None:
        return hours_between(created_at, finished_at) > target_hours
    return (now - parse(created_at)).total_seconds() / 3600 > target_hours


def build_dashboard(engine: Engine, now: datetime | None = None) -> dict:
    now = (now or datetime.now(timezone.utc)).replace(microsecond=0)
    first_week = week_start(now) - timedelta(weeks=WEEKS - 1)
    week_starts = [first_week + timedelta(weeks=i) for i in range(WEEKS)]
    index_of = {w: i for i, w in enumerate(week_starts)}

    with engine.connect() as conn:
        ticket_rows = conn.execute(select(tickets)).all()
        rating_rows = conn.execute(select(ratings)).all()

    volume = [0] * WEEKS
    first_reply: dict[str, list[float]] = {p: [] for p in PRIORITIES}
    solve: dict[str, list[float]] = {p: [] for p in PRIORITIES}
    breaches = {p: {"first_reply": 0, "solve": 0} for p in PRIORITIES}
    breached_by_week = [0] * WEEKS
    open_now = 0

    for t in ticket_rows:
        week = index_of.get(week_start(parse(t.created_at)))
        if week is not None:
            volume[week] += 1
        if t.status != "Solved":
            open_now += 1
        if t.first_answered_at:
            first_reply[t.priority].append(hours_between(t.created_at, t.first_answered_at))
        if t.solved_at:
            solve[t.priority].append(hours_between(t.created_at, t.solved_at))
        reply_target, solve_target = SLA_HOURS[t.priority]
        late_reply = is_breached(reply_target, t.created_at, t.first_answered_at, now)
        late_solve = is_breached(solve_target, t.created_at, t.solved_at, now)
        breaches[t.priority]["first_reply"] += late_reply
        breaches[t.priority]["solve"] += late_solve
        if (late_reply or late_solve) and week is not None:
            breached_by_week[week] += 1

    def med(values: list[float]) -> float | None:
        return round(median(values), 1) if values else None

    scores_by_week: list[list[int]] = [[] for _ in range(WEEKS)]
    for r in rating_rows:
        week = index_of.get(week_start(parse(r.created_at)))
        if week is not None:
            scores_by_week[week].append(r.rating)
    all_scores = [r.rating for r in rating_rows]
    all_first = [h for values in first_reply.values() for h in values]
    all_solve = [h for values in solve.values() for h in values]

    return {
        "generated_at": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "summary": {
            "total_tickets": len(ticket_rows),
            "open_tickets": open_now,
            "median_first_reply_hours": med(all_first),
            "median_solve_hours": med(all_solve),
            "breached_tickets": sum(
                1
                for t in ticket_rows
                if is_breached(SLA_HOURS[t.priority][0], t.created_at, t.first_answered_at, now)
                or is_breached(SLA_HOURS[t.priority][1], t.created_at, t.solved_at, now)
            ),
            "average_rating": round(sum(all_scores) / len(all_scores), 2) if all_scores else None,
            "rating_count": len(all_scores),
        },
        "weekly": [
            {
                "week_start": w.strftime("%Y-%m-%d"),
                "tickets": volume[i],
                "breached": breached_by_week[i],
                "average_rating": (
                    round(sum(scores_by_week[i]) / len(scores_by_week[i]), 2) if scores_by_week[i] else None
                ),
                "rating_count": len(scores_by_week[i]),
            }
            for i, w in enumerate(week_starts)
        ],
        "response_times": [
            {
                "priority": p,
                "median_first_reply_hours": med(first_reply[p]),
                "median_solve_hours": med(solve[p]),
                "first_reply_target_hours": SLA_HOURS[p][0],
                "solve_target_hours": SLA_HOURS[p][1],
            }
            for p in PRIORITIES
        ],
        "breaches": [
            {"priority": p, "first_reply": breaches[p]["first_reply"], "solve": breaches[p]["solve"]}
            for p in PRIORITIES
        ],
    }
