export type Priority = "Low" | "Normal" | "High" | "Urgent";
export type Status = "New" | "Open" | "Waiting on customer" | "Solved";

export type SlaState = "ok" | "at_risk" | "breached" | "met" | "missed";

export interface SlaClock {
  target_seconds: number;
  due_at: string;
  seconds_left: number;
  state: SlaState;
}

export interface Sla {
  first_reply: SlaClock;
  solve: SlaClock;
  breached: boolean;
  at_risk: boolean;
}

export interface Ticket {
  id: number;
  subject: string;
  status: Status;
  priority: Priority;
  created_at: string;
  first_answered_at: string | null;
  solved_at: string | null;
  sla: Sla;
  contact: { id: number; name: string };
  organization: { id: number; name: string };
  assignee: { id: number; name: string } | null;
  rating: Rating | null;
}

export interface Rating {
  score: number;
  comment: string | null;
  created_at: string;
}

export interface SatisfactionTicket {
  id: number;
  subject: string;
  contact_name: string;
  assignee_name: string | null;
  rating: Rating | null;
}

export type MessageKind = "customer" | "reply" | "note";

export interface TimelineMessage {
  type: "message";
  id: number;
  kind: MessageKind;
  author: string | null;
  body: string;
  created_at: string;
}

export interface TimelineEvent {
  type: "event";
  id: number;
  field: "status" | "priority" | "assignee";
  old_value: string | null;
  new_value: string | null;
  actor: string | null;
  created_at: string;
}

export type TimelineItem = TimelineMessage | TimelineEvent;

export interface TicketDetail extends Ticket {
  timeline: TimelineItem[];
}

export interface TicketChanges {
  status?: Status;
  priority?: Priority;
  assignee_id?: number | null;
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

export interface Dashboard {
  generated_at: string;
  summary: {
    total_tickets: number;
    open_tickets: number;
    median_first_reply_hours: number | null;
    median_solve_hours: number | null;
    breached_tickets: number;
    average_rating: number | null;
    rating_count: number;
  };
  weekly: {
    week_start: string;
    tickets: number;
    breached: number;
    average_rating: number | null;
    rating_count: number;
  }[];
  response_times: {
    priority: Priority;
    median_first_reply_hours: number | null;
    median_solve_hours: number | null;
    first_reply_target_hours: number;
    solve_target_hours: number;
  }[];
  breaches: { priority: Priority; first_reply: number; solve: number }[];
}

export interface ArticleSummary {
  id: number;
  title: string;
  category: string;
  snippet: string;
  updated_at: string;
  ticket_count?: number;
}

export interface Article {
  id: number;
  title: string;
  category: string;
  body: string;
  created_at: string;
  updated_at: string;
  tickets: {
    id: number;
    subject: string;
    status: Status;
    priority: Priority;
    created_at: string;
    organization: { name: string };
  }[];
}

export interface ArticleInput {
  title: string;
  category: string;
  body: string;
}
