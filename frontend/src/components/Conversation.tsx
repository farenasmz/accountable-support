import { formatDateTime } from "../format";
import type { TimelineEvent, TimelineItem, TimelineMessage } from "../types";

const KIND_LABEL: Record<TimelineMessage["kind"], string> = {
  customer: "Customer",
  reply: "Reply",
  note: "Internal note",
};

export function describeEvent(e: TimelineEvent): string {
  const who = e.actor ?? "The team";
  switch (e.field) {
    case "status":
      return `${who} changed the status from ${e.old_value} to ${e.new_value}`;
    case "priority":
      return `${who} changed the priority from ${e.old_value} to ${e.new_value}`;
    case "assignee":
      if (!e.new_value) return `${who} unassigned the ticket (was ${e.old_value})`;
      if (!e.old_value) return `${who} assigned the ticket to ${e.new_value}`;
      return `${who} reassigned the ticket from ${e.old_value} to ${e.new_value}`;
  }
}

export default function Conversation({ items }: { items: TimelineItem[] }) {
  return (
    <ol className="conversation" aria-label="Conversation">
      {items.map((item) =>
        item.type === "event" ? (
          <li key={`e${item.id}`} className="entry change">
            {describeEvent(item)} <time dateTime={item.created_at}>{formatDateTime(item.created_at)}</time>
          </li>
        ) : (
          <li key={`m${item.id}`} className={`entry message kind-${item.kind}`}>
            <div className="entry-head">
              <strong>{item.author ?? (item.kind === "customer" ? "Customer" : "Support team")}</strong>
              <span className="entry-kind">{KIND_LABEL[item.kind]}</span>
              <time dateTime={item.created_at}>{formatDateTime(item.created_at)}</time>
            </div>
            <p className="entry-body">{item.body}</p>
          </li>
        ),
      )}
    </ol>
  );
}
