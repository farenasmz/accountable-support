import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../App";
import { makeTicket } from "../test/fixtures";

afterEach(() => vi.unstubAllGlobals());

/** Serves the ticket, and an empty list of linked articles. */
const ticketApi = (ticket: ReturnType<typeof makeTicket>) =>
  vi.fn(async (url: string) =>
    new Response(JSON.stringify(url.endsWith("/articles") ? { articles: [] } : ticket)),
  );

describe("ticket page", () => {
  it("shows the ticket's summary", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      new Response(JSON.stringify(url.endsWith("/articles") ? { articles: [] } : makeTicket())),
    ));
    render(<MemoryRouter initialEntries={["/tickets/1001"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Wifi drops every afternoon" })).toBeInTheDocument();
    expect(screen.getByText("Sam Carter, Harbor & Pine")).toBeInTheDocument();
    expect(screen.getByText("Not yet", { selector: "dd" })).toBeInTheDocument();
  });

  it("shows the targets with their time left", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(makeTicket()))));
    render(<MemoryRouter initialEntries={["/tickets/1001"]}><App /></MemoryRouter>);
    const targets = await screen.findByRole("region", { name: "Service targets" });
    expect(targets).toHaveTextContent("Met");
    expect(targets).toHaveTextContent("2 h left");
    expect(targets).toHaveTextContent("Target 4 h");
    expect(screen.queryByText("This ticket is past a target.")).not.toBeInTheDocument();
  });

  it("says when a ticket is past a target", async () => {
    const ticket = makeTicket();
    ticket.sla = {
      ...ticket.sla,
      breached: true,
      solve: { ...ticket.sla.solve, state: "breached", seconds_left: -600 },
    };
    vi.stubGlobal("fetch", ticketApi(ticket));
    render(<MemoryRouter initialEntries={["/tickets/1001"]}><App /></MemoryRouter>);
    expect(await screen.findByText("This ticket is past a target.")).toBeInTheDocument();
    expect(screen.getByText("10 min overdue")).toBeInTheDocument();
  });

  it("shows the rating and the satisfaction link on a solved ticket", async () => {
    const rating = { score: 4, comment: "Fixed fast", created_at: "2026-03-02T10:00:00Z" };
    vi.stubGlobal("fetch", ticketApi(makeTicket({ status: "Solved", rating })));
    render(<MemoryRouter initialEntries={["/tickets/1001"]}><App /></MemoryRouter>);
    expect(await screen.findByText("Fixed fast")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "4 out of 5" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /\/satisfaction\/1001$/ })).toBeInTheDocument();
  });

  it("does not show satisfaction on an open ticket", async () => {
    vi.stubGlobal("fetch", ticketApi(makeTicket()));
    render(<MemoryRouter initialEntries={["/tickets/1001"]}><App /></MemoryRouter>);
    await screen.findByRole("heading", { name: "Wifi drops every afternoon" });
    expect(screen.queryByText("Customer satisfaction")).not.toBeInTheDocument();
  });

  it("says when the ticket does not exist", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
    render(<MemoryRouter initialEntries={["/tickets/9"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent("Not found");
  });
});
