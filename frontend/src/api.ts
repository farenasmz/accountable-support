import type { MessageKind, Meta, NewTicket, Rating, SatisfactionTicket, Ticket, TicketChanges, TicketDetail } from "./types";

export class ApiError extends Error {}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new ApiError("Could not reach the server. Is it running?");
  }
  if (!response.ok) {
    throw new ApiError(
      response.status === 404 ? "Not found." : "Something went wrong. Please try again.",
    );
  }
  return response.json() as Promise<T>;
}

export interface TicketQuery {
  q: string;
  status: string;
  priority: string;
  organization: string;
  assignee: string;
  sla: string;
  sort: string;
  order: string;
}

export function fetchTickets(query: TicketQuery, signal?: AbortSignal) {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.status) params.set("status", query.status);
  if (query.priority) params.set("priority", query.priority);
  if (query.organization) params.set("organization_id", query.organization);
  if (query.assignee) params.set("assignee", query.assignee);
  if (query.sla) params.set("sla", query.sla);
  params.set("sort", query.sort);
  params.set("order", query.order);
  return request<{ tickets: Ticket[]; total: number }>(`/api/tickets?${params}`, { signal });
}

export function fetchTicket(id: string) {
  return request<TicketDetail>(`/api/tickets/${encodeURIComponent(id)}`);
}

export function addMessage(id: number, kind: MessageKind, body: string) {
  return request<TicketDetail>(`/api/tickets/${id}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, body }),
  });
}

export function changeTicket(id: number, changes: TicketChanges) {
  return request<TicketDetail>(`/api/tickets/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
}

export function fetchSatisfaction(id: string) {
  return request<SatisfactionTicket>(`/api/satisfaction/${encodeURIComponent(id)}`);
}

export function submitRating(id: number, score: number, comment: string) {
  return request<Rating>(`/api/satisfaction/${id}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rating: score, comment }),
  });
}

export function createTicket(ticket: NewTicket) {
  return request<Ticket>("/api/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(ticket),
  });
}

let metaPromise: Promise<Meta> | null = null;

/** The team, organizations and contacts. They don't change while the app is open. */
export function fetchMeta(): Promise<Meta> {
  metaPromise ??= request<Meta>("/api/meta").catch((error) => {
    metaPromise = null;
    throw error;
  });
  return metaPromise;
}

export function resetMetaCache() {
  metaPromise = null;
}
