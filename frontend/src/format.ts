const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const weekLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const full = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** "12 minutes ago", "5 hours ago", "3 days ago", then a date like "14 Nov". */
export function formatAge(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const minutes = Math.max(0, Math.round((now.getTime() - then.getTime()) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ${days === 1 ? "day" : "days"} ago`;
  return dayMonth.format(then);
}

/** "45 min", "3 h 20 min", "2 days 4 h". Rounds down to the unit shown. */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(Math.abs(totalSeconds) / 60);
  if (minutes < 1) return "under 1 min";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  const unit = days === 1 ? "day" : "days";
  return rest ? `${days} ${unit} ${rest} h` : `${days} ${unit}`;
}

export function formatDateTime(iso: string): string {
  return full.format(new Date(iso));
}

/** Hours as "45 min", "5.5 h" or "2.3 days". */
export function formatHours(hours: number | null): string {
  if (hours === null) return "None yet";
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  if (hours < 48) return `${Math.round(hours * 10) / 10} h`;
  return `${Math.round((hours / 24) * 10) / 10} days`;
}

/** "3 Nov" from a date such as 2026-11-03. */
export function formatWeek(date: string): string {
  return weekLabel.format(new Date(`${date}T00:00:00Z`));
}
