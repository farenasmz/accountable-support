import { type FormEvent, useEffect, useRef, useState } from "react";
import { createTicket } from "../api";
import type { Meta, Priority, Ticket } from "../types";

interface Props {
  meta: Meta;
  onClose: () => void;
  onCreated: (ticket: Ticket) => void;
}

export default function NewTicketDialog({ meta, onClose, onCreated }: Props) {
  const [organizationId, setOrganizationId] = useState("");
  const [contactId, setContactId] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [priority, setPriority] = useState<Priority>("Normal");
  const [assigneeId, setAssigneeId] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const firstField = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    firstField.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const organization = meta.organizations.find((o) => String(o.id) === organizationId);

  function chooseOrganization(id: string) {
    setOrganizationId(id);
    // The main contact comes first in each organization's list.
    const first = meta.organizations.find((o) => String(o.id) === id)?.contacts[0];
    setContactId(first ? String(first.id) : "");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!contactId) return setError("Choose the customer who raised the ticket.");
    if (!subject.trim()) return setError("Add a subject.");
    if (!message.trim()) return setError("Add what the customer reported.");
    setError("");
    setSaving(true);
    try {
      const ticket = await createTicket({
        subject,
        message,
        priority,
        contact_id: Number(contactId),
        assignee_id: assigneeId ? Number(assigneeId) : null,
      });
      onCreated(ticket);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setSaving(false);
    }
  }

  return (
    <div className="overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="new-ticket-title">
        <h2 id="new-ticket-title">New ticket</h2>
        <form onSubmit={submit} noValidate>
          <div className="form-row">
            <label>
              Organization
              <select aria-label="Organization" ref={firstField} value={organizationId} onChange={(e) => chooseOrganization(e.target.value)}>
                <option value="">Choose an organization</option>
                {meta.organizations.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
            </label>
            <label>
              Customer
              <select aria-label="Customer" value={contactId} onChange={(e) => setContactId(e.target.value)} disabled={!organization}>
                {!organization && <option value="">Choose an organization first</option>}
                {organization?.contacts.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}, {c.job_title}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Subject
            <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} />
          </label>
          <label>
            What the customer reported
            <textarea rows={5} value={message} onChange={(e) => setMessage(e.target.value)} />
          </label>
          <div className="form-row">
            <label>
              Priority
              <select aria-label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
                {meta.priorities.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <label>
              Assignee
              <select aria-label="Assignee" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                <option value="">Unassigned</option>
                {meta.team.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="dialog-actions">
            <button type="button" className="button secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="button primary" disabled={saving}>
              {saving ? "Adding..." : "Add ticket"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
