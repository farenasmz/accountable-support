import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchTicket } from "../api";
import { PriorityBadge, StatusBadge } from "../components/Badges";
import TicketArticles from "../components/TicketArticles";
import SlaCell from "../components/SlaCell";
import SatisfactionPanel from "../components/SatisfactionPanel";
import { formatDateTime, formatDuration } from "../format";
import type { Ticket } from "../types";

// The ticket's summary. The conversation and the actions are added on this page by the ticket detail feature.
export default function TicketPage() {
  const { id = "" } = useParams();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setTicket(null);
    fetchTicket(id).then(setTicket, (e: Error) => setError(e.message));
  }, [id]);

  return (
    <>
      <p><Link to="/tickets">Back to tickets</Link></p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {ticket && (
        <>
          <header className="page-header">
            <div>
              <h1>{ticket.subject}</h1>
              <p className="muted">Ticket <span className="mono">{ticket.id}</span></p>
            </div>
          </header>
          <section className="panel summary">
            <dl>
              <dt>Customer</dt>
              <dd>{ticket.contact.name}, {ticket.organization.name}</dd>
              <dt>Status</dt>
              <dd><StatusBadge status={ticket.status} /></dd>
              <dt>Priority</dt>
              <dd><PriorityBadge priority={ticket.priority} /></dd>
              <dt>Assignee</dt>
              <dd>{ticket.assignee?.name ?? "Unassigned"}</dd>
              <dt>Created</dt>
              <dd>{formatDateTime(ticket.created_at)}</dd>
              <dt>First answered</dt>
              <dd>{ticket.first_answered_at ? formatDateTime(ticket.first_answered_at) : "Not yet"}</dd>
              <dt>Solved</dt>
              <dd>{ticket.solved_at ? formatDateTime(ticket.solved_at) : "Not yet"}</dd>
            </dl>
          </section>
          <TicketArticles ticketId={ticket.id} />
          <section className="panel sla-panel" aria-label="Service targets">
            <h2>Targets</h2>
            {ticket.sla.breached && <p className="sla-banner" role="status">This ticket is past a target.</p>}
            <dl>
              <dt>First reply</dt>
              <dd>
                <SlaCell clock={ticket.sla.first_reply} />
                <span className="muted"> Target {formatDuration(ticket.sla.first_reply.target_seconds)}, due {formatDateTime(ticket.sla.first_reply.due_at)}</span>
              </dd>
              <dt>Solve</dt>
              <dd>
                <SlaCell clock={ticket.sla.solve} />
                <span className="muted"> Target {formatDuration(ticket.sla.solve.target_seconds)}, due {formatDateTime(ticket.sla.solve.due_at)}</span>
              </dd>
            </dl>
          </section>
          <SatisfactionPanel ticket={ticket} />
        </>
      )}
    </>
  );
}
