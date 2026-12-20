"""SLA targets. The clocks run in calendar hours from when the ticket was created and never pause."""

from datetime import datetime, timedelta, timezone

# Priority -> (time to first reply, time to solve)
TARGETS = {
    "Urgent": (timedelta(hours=1), timedelta(hours=4)),
    "High": (timedelta(hours=4), timedelta(days=1)),
    "Normal": (timedelta(hours=8), timedelta(days=3)),
    "Low": (timedelta(days=1), timedelta(weeks=1)),
}

# A running clock is "at risk" once this share of the target time is left or less.
AT_RISK_SHARE = 0.25


def parse(value: str) -> datetime:
    return datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)


def stamp(value: datetime) -> str:
    return value.strftime("%Y-%m-%dT%H:%M:%SZ")


def clock(created: datetime, target: timedelta, done_at: datetime | None, now: datetime) -> dict:
    """One target's state.

    state is "met" or "missed" once the step is done (on time or late), and for
    a step still waiting "ok", "at_risk" or "breached". seconds_left is negative
    once the target has passed, and for a finished step it is how much time was
    left (or overrun) when it was done.
    """
    due = created + target
    if done_at is not None:
        left = due - done_at
        state = "met" if left >= timedelta(0) else "missed"
    else:
        left = due - now
        if left < timedelta(0):
            state = "breached"
        elif left <= target * AT_RISK_SHARE:
            state = "at_risk"
        else:
            state = "ok"
    return {
        "target_seconds": int(target.total_seconds()),
        "due_at": stamp(due),
        "seconds_left": int(left.total_seconds()),
        "state": state,
    }


def sla_for(priority: str, created_at: str, first_answered_at: str | None, solved_at: str | None, now: datetime) -> dict:
    created = parse(created_at)
    first_target, solve_target = TARGETS[priority]
    first = clock(created, first_target, parse(first_answered_at) if first_answered_at else None, now)
    solve = clock(created, solve_target, parse(solved_at) if solved_at else None, now)
    breached = any(c["state"] in ("breached", "missed") for c in (first, solve))
    at_risk = not breached and any(c["state"] == "at_risk" for c in (first, solve))
    return {"first_reply": first, "solve": solve, "breached": breached, "at_risk": at_risk}
