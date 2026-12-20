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
    sla: {
      first_reply: { target_seconds: 14400, due_at: "2026-03-01T13:00:00Z", seconds_left: 12600, state: "met" },
      solve: { target_seconds: 86400, due_at: "2026-03-02T09:00:00Z", seconds_left: 7200, state: "at_risk" },
      breached: false,
      at_risk: true,
    },
    contact: { id: 1, name: "Sam Carter" },
    organization: { id: 1, name: "Harbor & Pine" },
    assignee: { id: 1, name: "Maya Brooks" },
    rating: null,
    ...overrides,
  };
}

export const articleSummaries = [
  { id: 1, title: "Resetting a staff password", category: "Accounts", snippet: "Passwords are reset from the admin page.", updated_at: "2026-03-01T09:00:00Z", ticket_count: 2 },
  { id: 2, title: "Fixing double bookings", category: "Booking system", snippet: "Check the sync setting.", updated_at: "2026-03-01T09:00:00Z", ticket_count: 0 },
];
