import { Link } from "react-router-dom";
import { formatAge, formatDateTime } from "../format";
import type { Ticket } from "../types";
import SlaCell from "./SlaCell";
import { RatingStars } from "./RatingStars";
import { PriorityBadge, StatusBadge } from "./Badges";

export const columns = [
  { key: "number", label: "No.", firstOrder: "desc" },
  { key: "subject", label: "Subject", firstOrder: "asc" },
  { key: "customer", label: "Customer", firstOrder: "asc" },
  { key: "organization", label: "Organization", firstOrder: "asc" },
  { key: "priority", label: "Priority", firstOrder: "desc" },
  { key: "status", label: "Status", firstOrder: "asc" },
  { key: "assignee", label: "Assignee", firstOrder: "asc" },
  { key: "created", label: "Created", firstOrder: "desc" },
  { key: "rating", label: "Rating", firstOrder: "desc" },
] as const;

const slaColumns = ["First reply", "Solve"];

interface Props {
  tickets: Ticket[];
  sort: string;
  order: string;
  onSort: (key: string, firstOrder: string) => void;
}

export default function TicketTable({ tickets, sort, order, onSort }: Props) {
  return (
    <table className="tickets">
      <thead>
        <tr>
          {columns.map((column) => {
            const active = sort === column.key;
            return (
              <th
                key={column.key}
                scope="col"
                aria-sort={active ? (order === "asc" ? "ascending" : "descending") : "none"}
              >
                <button type="button" className="sort" onClick={() => onSort(column.key, column.firstOrder)}>
                  {column.label}
                  <span className="sort-arrow" aria-hidden="true">
                    {active ? (order === "asc" ? "↑" : "↓") : ""}
                  </span>
                </button>
              </th>
            );
          })}
          {slaColumns.map((label) => (
            <th key={label} scope="col"><span className="sla-heading">{label}</span></th>
          ))}
        </tr>
      </thead>
      <tbody>
        {tickets.map((ticket) => (
          <tr key={ticket.id} className={ticket.sla.breached ? "row-breached" : undefined}>
            <td className="mono">{ticket.id}</td>
            <td className="subject">
              <Link to={`/tickets/${ticket.id}`}>{ticket.subject}</Link>
            </td>
            <td>{ticket.contact.name}</td>
            <td>{ticket.organization.name}</td>
            <td><PriorityBadge priority={ticket.priority} /></td>
            <td><StatusBadge status={ticket.status} /></td>
            <td>{ticket.assignee?.name ?? <span className="muted">Unassigned</span>}</td>
            <td title={formatDateTime(ticket.created_at)}>{formatAge(ticket.created_at)}</td>
            <td><SlaCell clock={ticket.sla.first_reply} /></td>
            <td><SlaCell clock={ticket.sla.solve} /></td>
            <td>{ticket.rating ? <RatingStars score={ticket.rating.score} /> : <span className="muted">-</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
