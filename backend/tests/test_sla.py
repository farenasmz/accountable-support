from datetime import datetime, timedelta, timezone

import pytest

from support.sla import sla_for, stamp

NOW = datetime(2026, 3, 10, 12, 0, 0, tzinfo=timezone.utc)


def ago(**delta) -> str:
    return stamp(NOW - timedelta(**delta))


@pytest.mark.parametrize(
    "priority, first_hours, solve_hours",
    [("Urgent", 1, 4), ("High", 4, 24), ("Normal", 8, 72), ("Low", 24, 168)],
)
def test_targets_per_priority(priority, first_hours, solve_hours):
    sla = sla_for(priority, stamp(NOW), None, None, NOW)
    assert sla["first_reply"]["target_seconds"] == first_hours * 3600
    assert sla["solve"]["target_seconds"] == solve_hours * 3600
    assert sla["first_reply"]["seconds_left"] == first_hours * 3600
    assert sla["first_reply"]["due_at"] == stamp(NOW + timedelta(hours=first_hours))


def test_new_ticket_is_on_track():
    sla = sla_for("Normal", ago(hours=1), None, None, NOW)
    assert sla["first_reply"]["state"] == "ok"
    assert sla["first_reply"]["seconds_left"] == 7 * 3600
    assert sla["solve"]["state"] == "ok"
    assert not sla["breached"] and not sla["at_risk"]


def test_close_to_a_target_is_at_risk():
    # Urgent first reply is 1 hour; 50 minutes in leaves 10 minutes, under a quarter.
    sla = sla_for("Urgent", ago(minutes=50), None, None, NOW)
    assert sla["first_reply"]["state"] == "at_risk"
    assert sla["at_risk"] and not sla["breached"]


def test_past_a_target_is_breached():
    sla = sla_for("Urgent", ago(hours=2), None, None, NOW)
    assert sla["first_reply"]["state"] == "breached"
    assert sla["first_reply"]["seconds_left"] == -3600
    assert sla["breached"] and not sla["at_risk"]


def test_the_clock_does_not_pause_overnight():
    sla = sla_for("Normal", ago(hours=30), None, None, NOW)
    assert sla["first_reply"]["state"] == "breached"
    assert sla["solve"]["seconds_left"] == 42 * 3600


def test_answered_in_time_is_met_even_if_the_clock_would_have_run_out():
    sla = sla_for("High", ago(days=5), ago(days=5, hours=-3), ago(days=4, hours=1), NOW)
    assert sla["first_reply"]["state"] == "met"
    assert sla["first_reply"]["seconds_left"] == 3600
    assert sla["solve"]["state"] == "met"
    assert not sla["breached"]


def test_a_late_answer_stays_flagged():
    sla = sla_for("Urgent", ago(days=2), ago(days=2, hours=-3), ago(days=1), NOW)
    assert sla["first_reply"]["state"] == "missed"
    assert sla["first_reply"]["seconds_left"] == -2 * 3600
    assert sla["solve"]["state"] == "missed"
    assert sla["breached"]


def test_a_missed_first_reply_does_not_count_as_a_running_breach_after_the_answer():
    sla = sla_for("Normal", ago(hours=20), ago(hours=15), None, NOW)
    assert sla["first_reply"]["state"] == "met"
    assert sla["solve"]["state"] == "ok"
