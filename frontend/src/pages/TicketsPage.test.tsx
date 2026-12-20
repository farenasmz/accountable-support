import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import App from "../App";
import { resetMetaCache } from "../api";
import { makeTicket, meta } from "../test/fixtures";

const tickets = [
  makeTicket(),
  makeTicket({ id: 1002, subject: "Printer shows as offline", priority: "Low", status: "New", assignee: null }),
];

let calls: string[] = [];
let created: unknown = null;

function mockApi(list = tickets) {
  calls = [];
  created = null;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      calls.push(String(input));
      const json = (body: unknown, status = 200) =>
        new Response(JSON.stringify(body), { status });
      if (input === "/api/meta") return json(meta);
      if (input.startsWith("/api/tickets?")) return json({ tickets: list, total: list.length });
      if (input === "/api/tickets" && init?.method === "POST") {
        created = JSON.parse(String(init.body));
        return json(makeTicket({ id: 1151, subject: "New one" }), 201);
      }
      return json({}, 404);
    }),
  );
}

function renderApp(path = "/tickets") {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

beforeEach(() => resetMetaCache());
afterEach(() => vi.unstubAllGlobals());

describe("ticket list", () => {
  it("is the landing page and shows the tickets", async () => {
    mockApi();
    renderApp("/");
    expect(await screen.findByRole("link", { name: "Wifi drops every afternoon" })).toHaveAttribute("href", "/tickets/1001");
    expect(screen.getByText("Printer shows as offline")).toBeInTheDocument();
    expect(screen.getByText("2 tickets")).toBeInTheDocument();
    expect(screen.getByText("Unassigned", { selector: "td span" })).toBeInTheDocument();
  });

  it("shows the time left on each target and flags a breach", async () => {
    const clock = (state: "ok" | "breached" | "met", seconds_left: number) => ({
      target_seconds: 3600, due_at: "2026-03-01T10:00:00Z", seconds_left, state,
    });
    const late = makeTicket({
      id: 1003,
      subject: "Server down",
      sla: { first_reply: clock("breached", -2 * 3600), solve: clock("ok", 3 * 3600), breached: true, at_risk: false },
    });
    mockApi([makeTicket(), late]);
    renderApp();
    const row = (await screen.findByRole("link", { name: "Server down" })).closest("tr")!;
    expect(row).toHaveClass("row-breached");
    expect(within(row).getByText("2 h overdue")).toBeInTheDocument();
    expect(within(row).getByText("3 h left")).toBeInTheDocument();
    const normal = screen.getByRole("link", { name: "Wifi drops every afternoon" }).closest("tr")!;
    expect(within(normal).getByText("Met")).toBeInTheDocument();
    expect(within(normal).getByText("2 h left")).toBeInTheDocument();
  });

  it("filters to breached tickets and keeps that in the address", async () => {
    mockApi();
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("Wifi drops every afternoon");
    await user.click(screen.getByRole("checkbox", { name: "Breached only" }));
    await waitFor(() => expect(new URLSearchParams(calls.at(-1)!.split("?")[1]).get("sla")).toBe("breached"));
    expect(screen.getByText("2 tickets match your filters")).toBeInTheDocument();
  });

  it("filters by status, priority, organization and assignee", async () => {
    mockApi();
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("Wifi drops every afternoon");
    await user.selectOptions(screen.getByLabelText("Status"), "Open");
    await user.selectOptions(screen.getByLabelText("Priority"), "High");
    await user.selectOptions(screen.getByLabelText("Organization"), "Kestrel Freight");
    await user.selectOptions(screen.getByLabelText("Assignee"), "Unassigned");
    await waitFor(() => {
      const last = new URLSearchParams(calls.at(-1)!.split("?")[1]);
      expect(last.get("status")).toBe("Open");
      expect(last.get("priority")).toBe("High");
      expect(last.get("organization_id")).toBe("2");
      expect(last.get("assignee")).toBe("none");
    });
  });

  it("clears filters", async () => {
    mockApi();
    const user = userEvent.setup();
    renderApp("/tickets?status=Open");
    await screen.findByText("Wifi drops every afternoon");
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(calls.at(-1)).not.toContain("status="));
  });

  it("searches after a pause in typing", async () => {
    mockApi();
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("Wifi drops every afternoon");
    await user.type(screen.getByRole("searchbox"), "kestrel");
    await waitFor(() => expect(calls.at(-1)).toContain("q=kestrel"));
  });

  it("sorts when a column heading is clicked, and again to reverse", async () => {
    mockApi();
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("Wifi drops every afternoon");
    const heading = screen.getByRole("columnheader", { name: /Subject/ });
    await user.click(within(heading).getByRole("button"));
    await waitFor(() => expect(calls.at(-1)).toContain("sort=subject&order=asc"));
    expect(heading).toHaveAttribute("aria-sort", "ascending");
    await user.click(within(heading).getByRole("button"));
    await waitFor(() => expect(calls.at(-1)).toContain("sort=subject&order=desc"));
  });

  it("says when nothing matches", async () => {
    mockApi([]);
    renderApp("/tickets?q=zzz");
    expect(await screen.findByText(/No tickets match/)).toBeInTheDocument();
  });

  it("shows an error when the server can't be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    renderApp();
    expect(await screen.findAllByText(/Could not reach the server/)).not.toHaveLength(0);
  });
});

describe("new ticket", () => {
  it("adds a ticket for the chosen customer", async () => {
    mockApi();
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("Wifi drops every afternoon");
    await user.click(screen.getByRole("button", { name: "New ticket" }));
    const dialog = screen.getByRole("dialog");

    await user.selectOptions(within(dialog).getByLabelText("Organization"), "1");
    expect(within(dialog).getByLabelText("Customer")).toHaveDisplayValue("Sam Carter, Owner");
    await user.selectOptions(within(dialog).getByLabelText("Customer"), "Julia Ferreira, Front of House Manager");
    await user.type(within(dialog).getByLabelText("Subject"), "Card machine offline");
    await user.type(within(dialog).getByLabelText("What the customer reported"), "It says no connection.");
    await user.selectOptions(within(dialog).getByLabelText("Priority"), "Urgent");
    await user.selectOptions(within(dialog).getByLabelText("Assignee"), "Tom Reilly");
    await user.click(within(dialog).getByRole("button", { name: "Add ticket" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(created).toEqual({
      subject: "Card machine offline",
      message: "It says no connection.",
      priority: "Urgent",
      contact_id: 2,
      assignee_id: 2,
    });
    expect(screen.getByRole("status")).toHaveTextContent("Ticket 1151 added.");
  });

  it("asks for the missing details", async () => {
    mockApi();
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("Wifi drops every afternoon");
    await user.click(screen.getByRole("button", { name: "New ticket" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Add ticket" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Choose the customer");
    await user.selectOptions(within(dialog).getByLabelText("Organization"), "Kestrel Freight");
    await user.click(within(dialog).getByRole("button", { name: "Add ticket" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Add a subject");
    expect(created).toBeNull();
  });

  it("closes with Escape", async () => {
    mockApi();
    const user = userEvent.setup();
    renderApp();
    await screen.findByText("Wifi drops every afternoon");
    await user.click(screen.getByRole("button", { name: "New ticket" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
