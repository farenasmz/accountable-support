# Accountable Support

The starting point for the optional Claude Code Projects lesson at the end of Week 2 Day 4. Accountable Support is a ticket system for the support team behind [Accountable](https://github.com/ed-donner/accountable).

Make your own copy with **Use this template** rather than a fork. The steps are in [course/instructions.md](course/instructions.md).

## Running the app

You need [Node](https://nodejs.org) 24 or later and [uv](https://docs.astral.sh/uv/getting-started/installation/) installed. Everything else is fetched on the first run.

```
npm run dev
```

Open <http://localhost:5180>. The backend runs on port 8780 and the frontend on 5180. The first start installs the packages and fills a new database (`data/support.db`) with sample data: 24 customer organizations, 4 team members and about 150 tickets from the past three months.

What it does so far:

- **Ticket list** (the landing page): search over subjects, customers, organizations and ticket numbers; filters by status, priority, organization and assignee; sort by clicking a column heading; the filters and sort are kept in the address.
- **New ticket**: adds a ticket for a customer, with a subject, what they reported, a priority and an optional assignee. It starts as New.
- **Dashboard**: figures and four charts over the last 13 weeks: ticket volume by week, satisfaction over time, median first reply and solve time by priority, and SLA breaches by priority.
- **SLA targets**: every priority has a target for the first reply and for solving (Urgent 1 hour and 4 hours, High 4 hours and 1 day, Normal 8 hours and 3 days, Low 1 day and 1 week), counted in calendar hours from when the ticket was created. The list has a column for each target showing the time left. A target close to running out shows an amber dot, and a ticket past one is flagged as breached in red. The **Breached only** box filters the list to breached tickets, and the ticket page has a Targets panel.
- **Ticket page**: the whole conversation, oldest first: the customer's messages, the team's replies, internal notes (shown in yellow) and a line for every change of status, priority or assignee. From the page you can reply, add an internal note, record the customer's answer, and change the status, priority or assignee. Replies and notes are written as the ticket's assignee. The first reply sets when the ticket was first answered; a note doesn't. Solving a ticket sets its solved time, and reopening it clears it. It also lists the knowledge base articles linked to the ticket, and you can search the articles and link or unlink one.
- **Knowledge base**: help articles with a title, a category and a body. Search them, filter by category, write a new one or edit an existing one. An article lists the tickets linked to it.
- **Customer satisfaction**: a solved ticket shows a link to its satisfaction page (`/satisfaction/<ticket number>`), where the customer rates the answer from 1 to 5 and can leave a comment. No email is sent, so open the link to try it. Each ticket can be rated once. The rating and comment show on the ticket page, and the ticket list has a sortable Rating column.

Other commands:

- `npm test` runs everything: type checks, unit tests and the end-to-end tests (these need Google Chrome installed).
- `npm run check:quick` runs the type checks and unit tests only, as CI does.
- `npm run seed` resets the data to the sample data, after asking. Stop `npm run dev` first if you can.
