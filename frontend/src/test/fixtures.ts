import type { Meta, Ticket } from "../types";

export const meta: Meta = {
  statuses: ["New", "Open", "Waiting on customer", "Solved"],
  priorities: ["Low", "Normal", "High", "Urgent"],
  team: [
    { id: 1, name: "Maya Brooks" },
    { id: 2, name: "Tom Reilly" },
  ],
  organizations: [
    {
      id: 1,
      name: "Harbor & Pine",
      industry: "Hospitality",
      contacts: [
        { id: 1, name: "Sam Carter", job_title: "Owner" },
        { id: 2, name: "Julia Ferreira", job_title: "Front of House Manager" },
      ],
    },
    {
      id: 2,
      name: "Kestrel Freight",
      industry: "Logistics",
      contacts: [{ id: 3, name: "Jonas Weber", job_title: "Operations Director" }],
    },
  ],
};

export function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 1001,
    subject: "Wifi drops every afternoon",
    status: "Open",
    priority: "High",
    created_at: "2026-03-01T09:00:00Z",
    first_answered_at: "2026-03-01T09:30:00Z",
    solved_at: null,
    contact: { id: 1, name: "Sam Carter" },
    organization: { id: 1, name: "Harbor & Pine" },
    assignee: { id: 1, name: "Maya Brooks" },
    rating: null,
    ...overrides,
  };
}
