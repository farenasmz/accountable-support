import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { addMessage, changeTicket, fetchMeta, fetchTicket } from "../api";
import { PriorityBadge, StatusBadge } from "../components/Badges";
import Conversation from "../components/Conversation";
import TicketArticles from "../components/TicketArticles";
import SatisfactionPanel from "../components/SatisfactionPanel";
import SlaCell from "../components/SlaCell";
import { formatDateTime, formatDuration } from "../format";
import type { MessageKind, Meta, Priority, Status, TicketDetail } from "../types";

const COMPOSER_KINDS: { kind: MessageKind; label: string; button: string }[] = [
  { kind: "reply", label: "Reply to customer", button: "Send reply" },
  { kind: "note", label: "Internal note", button: "Add note" },
  { kind: "customer", label: "Customer's answer", button: "Record answer" },
];

export default function TicketPage() {
  const { id = "" } = useParams();
  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [error, setError] = useState("");
  const [kind, setKind] = useState<MessageKind>("reply");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTicket(null);
    setError("");
    setBody("");
    fetchTicket(id).then(setTicket, (e: Error) => setError(e.message));
  }, [id]);

  useEffect(() => {
    fetchMeta().then(setMeta, () => {});
  }, []);

  async function run(action: () => Promise<TicketDetail>): Promise<boolean> {
    setBusy(true);
    setError("");
    try {
      setTicket(await action());
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ticket || !body.trim()) return;
    if (await run(() => addMessage(ticket.id, kind, body.trim()))) setBody("");
  }

  const current = COMPOSER_KINDS.find((k) => k.kind === kind)!;
  const assignee = ticket?.assignee?.name;

  return (
    <>
      <p><Link to="/tickets">Back to tickets</Link></p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {ticket && (
        <>
          <header className="page-header">
            <div>
              <h1>{ticket.subject}</h1>
              <p className="muted">
                Ticket <span className="mono">{ticket.id}</span> · {ticket.contact.name}, {ticket.organization.name}
              </p>
            </div>
          </header>
          <div className="ticket-layout">
            <div>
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
              <TicketArticles ticketId={ticket.id} />
              <section className="panel">
                <Conversation items={ticket.timeline} />
              </section>
              <SatisfactionPanel ticket={ticket} />
              <form className="panel composer" onSubmit={submit} aria-label="Add to the conversation">
                <div className="composer-kinds" role="radiogroup" aria-label="What to add">
                  {COMPOSER_KINDS.map((k) => (
                    <label key={k.kind} className={kind === k.kind ? "selected" : ""}>
                      <input
                        type="radio"
                        name="kind"
                        checked={kind === k.kind}
                        onChange={() => setKind(k.kind)}
                      />
                      {k.label}
                    </label>
                  ))}
                </div>
                <textarea
                  aria-label="Message"
                  rows={5}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={
                    kind === "reply"
                      ? "Write a reply the customer will see"
                      : kind === "note"
                        ? "Write a note only the team will see"
                        : "Paste or type what the customer said"
                  }
                />
                <div className="composer-footer">
                  <span className="muted">
                    {kind === "customer"
                      ? "Recorded as the customer's message."
                      : assignee
                        ? `Written as ${assignee}.`
                        : "No assignee, so this is written as the support team."}
                  </span>
                  <button className="button primary" type="submit" disabled={busy || !body.trim()}>
                    {current.button}
                  </button>
                </div>
              </form>
            </div>
            <aside className="panel summary">
              <h2>Details</h2>
              <div className="field">
                <label htmlFor="ticket-status">Status</label>
                <select
                  id="ticket-status"
                  value={ticket.status}
                  disabled={busy}
                  onChange={(e) => run(() => changeTicket(ticket.id, { status: e.target.value as Status }))}
                >
                  {(meta?.statuses ?? [ticket.status]).map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="ticket-priority">Priority</label>
                <select
                  id="ticket-priority"
                  value={ticket.priority}
                  disabled={busy}
                  onChange={(e) => run(() => changeTicket(ticket.id, { priority: e.target.value as Priority }))}
                >
                  {(meta?.priorities ?? [ticket.priority]).map((p) => <option key={p}>{p}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="ticket-assignee">Assignee</label>
                <select
                  id="ticket-assignee"
                  value={ticket.assignee?.id ?? ""}
                  disabled={busy}
                  onChange={(e) =>
                    run(() =>
                      changeTicket(ticket.id, { assignee_id: e.target.value ? Number(e.target.value) : null }),
                    )
                  }
                >
                  <option value="">Unassigned</option>
                  {(meta?.team ?? (ticket.assignee ? [ticket.assignee] : [])).map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>
              <dl>
                <dt>Now</dt>
                <dd><StatusBadge status={ticket.status} /> <PriorityBadge priority={ticket.priority} /></dd>
                <dt>Created</dt>
                <dd>{formatDateTime(ticket.created_at)}</dd>
                <dt>First answered</dt>
                <dd>{ticket.first_answered_at ? formatDateTime(ticket.first_answered_at) : "Not yet"}</dd>
                <dt>Solved</dt>
                <dd>{ticket.solved_at ? formatDateTime(ticket.solved_at) : "Not yet"}</dd>
              </dl>
            </aside>
          </div>
        </>
      )}
    </>
  );
}
