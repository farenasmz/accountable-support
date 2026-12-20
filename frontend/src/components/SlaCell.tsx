import { formatDuration } from "../format";
import type { SlaClock } from "../types";

/** What a target's clock says, in words: time left, how late, or whether it was met. */
export function slaText(clock: SlaClock): string {
  switch (clock.state) {
    case "ok":
    case "at_risk":
      return `${formatDuration(clock.seconds_left)} left`;
    case "breached":
      return `${formatDuration(clock.seconds_left)} overdue`;
    case "met":
      return "Met";
    case "missed":
      return `Missed by ${formatDuration(clock.seconds_left)}`;
  }
}

export default function SlaCell({ clock }: { clock: SlaClock }) {
  const flag = clock.state === "breached" || clock.state === "at_risk";
  return (
    <span className={`sla sla-${clock.state}`} data-state={clock.state} title={clock.state === "breached" ? "Breached" : undefined}>
      {flag && <span className="sla-dot" aria-hidden="true" />}
      {slaText(clock)}
    </span>
  );
}
