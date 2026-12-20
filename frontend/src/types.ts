export type Priority = "Low" | "Normal" | "High" | "Urgent";
export type Status = "New" | "Open" | "Waiting on customer" | "Solved";

export interface Ticket {
  id: number;
  subject: string;
  status: Status;
  priority: Priority;
  created_at: string;
  first_answered_at: string | null;
  solved_at: string | null;
  contact: { id: number; name: string };
  organization: { id: number; name: string };
  assignee: { id: number; name: string } | null;
}

export interface Meta {
  statuses: Status[];
  priorities: Priority[];
  team: { id: number; name: string }[];
  organizations: {
    id: number;
    name: string;
    industry: string;
    contacts: { id: number; name: string; job_title: string }[];
  }[];
}

export interface NewTicket {
  subject: string;
  contact_id: number;
  priority: Priority;
  assignee_id: number | null;
  message: string;
}
