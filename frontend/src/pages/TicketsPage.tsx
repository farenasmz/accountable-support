import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { fetchMeta, fetchTickets } from "../api";
import NewTicketDialog from "../components/NewTicketDialog";
import TicketTable from "../components/TicketTable";
import type { Meta, Ticket } from "../types";

export default function TicketsPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const status = params.get("status") ?? "";
  const priority = params.get("priority") ?? "";
  const organization = params.get("organization") ?? "";
  const assignee = params.get("assignee") ?? "";
  const breachedOnly = params.get("sla") === "breached";
  const sort = params.get("sort") ?? "created";
  const order = params.get("order") ?? "desc";

  const [meta, setMeta] = useState<Meta | null>(null);
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState(q);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [added, setAdded] = useState<Ticket | null>(null);
  const [reloads, setReloads] = useState(0);

  const update = useCallback(
    (changes: Record<string, string>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  useEffect(() => {
    fetchMeta().then(setMeta, (e: Error) => setError(e.message));
  }, []);

  // The box updates the address after a short pause in typing.
  useEffect(() => {
    if (search === q) return;
    const timer = setTimeout(() => update({ q: search.trim() }), 250);
    return () => clearTimeout(timer);
  }, [search, q, update]);

  useEffect(() => {
    const controller = new AbortController();
    fetchTickets({ q, status, priority, organization, assignee, sla: breachedOnly ? "breached" : "", sort, order }, controller.signal).then(
      (result) => {
        setTickets(result.tickets);
        setError("");
      },
      (e: Error) => {
        if (e.name !== "AbortError") setError(e.message);
      },
    );
    return () => controller.abort();
  }, [q, status, priority, organization, assignee, breachedOnly, sort, order, reloads]);

  const filtered = Boolean(q || status || priority || organization || assignee || breachedOnly);

  function clearFilters() {
    setSearch("");
    update({ q: "", status: "", priority: "", organization: "", assignee: "", sla: "" });
  }

  function onSort(key: string, firstOrder: string) {
    update({
      sort: key,
      order: sort === key ? (order === "asc" ? "desc" : "asc") : firstOrder,
    });
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Tickets</h1>
          <p className="muted" aria-live="polite">
            {tickets ? `${tickets.length} ${tickets.length === 1 ? "ticket" : "tickets"}` : "Loading"}
            {filtered && " match your filters"}
          </p>
        </div>
        <button type="button" className="button primary" onClick={() => setDialogOpen(true)} disabled={!meta}>
          New ticket
        </button>
      </header>

      {added && (
        <p className="notice" role="status">
          Ticket <Link to={`/tickets/${added.id}`}>{added.id}</Link> added.
        </p>
      )}

      <section className="panel filters" aria-label="Search and filters">
        <label className="search">
          <span className="visually-hidden">Search tickets</span>
          <input
            type="search"
            placeholder="Search subject, customer or organization"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          <span className="visually-hidden">Status</span>
          <select value={status} onChange={(e) => update({ status: e.target.value })} aria-label="Status">
            <option value="">All statuses</option>
            {meta?.statuses.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>
          <span className="visually-hidden">Priority</span>
          <select value={priority} onChange={(e) => update({ priority: e.target.value })} aria-label="Priority">
            <option value="">All priorities</option>
            {meta?.priorities.map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
        <label>
          <span className="visually-hidden">Organization</span>
          <select value={organization} onChange={(e) => update({ organization: e.target.value })} aria-label="Organization">
            <option value="">All organizations</option>
            {meta?.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
        <label>
          <span className="visually-hidden">Assignee</span>
          <select value={assignee} onChange={(e) => update({ assignee: e.target.value })} aria-label="Assignee">
            <option value="">Everyone</option>
            <option value="none">Unassigned</option>
            {meta?.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={breachedOnly}
            onChange={(e) => update({ sla: e.target.checked ? "breached" : "" })}
          />
          Breached only
        </label>
        {filtered && (
          <button type="button" className="button link" onClick={clearFilters}>Clear filters</button>
        )}
      </section>

      {error && <p className="form-error" role="alert">{error}</p>}

      <section className="panel table-panel">
        {tickets && tickets.length > 0 && (
          <TicketTable tickets={tickets} sort={sort} order={order} onSort={onSort} />
        )}
        {tickets && tickets.length === 0 && (
          <p className="empty">No tickets match. Try a different search or clear the filters.</p>
        )}
        {!tickets && !error && <p className="empty">Loading tickets...</p>}
      </section>

      {dialogOpen && meta && (
        <NewTicketDialog
          meta={meta}
          onClose={() => setDialogOpen(false)}
          onCreated={(ticket) => {
            setDialogOpen(false);
            setAdded(ticket);
            setReloads((n) => n + 1);
          }}
        />
      )}
    </>
  );
}
