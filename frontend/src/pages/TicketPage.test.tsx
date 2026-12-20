import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import App from "../App";
import { resetMetaCache } from "../api";
import { makeDetail, meta } from "../test/fixtures";

let requests: { url: string; method: string; body: unknown }[] = [];

function mockApi(respond?: (url: string, method: string, body: any) => unknown) {
  requests = [];
  resetMetaCache();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ url: String(input), method, body });
      if (input === "/api/meta") return new Response(JSON.stringify(meta));
      if (String(input).endsWith("/articles")) return new Response(JSON.stringify({ articles: [] }));
      if (respond) {
        const out = respond(String(input), method, body);
        if (out) return new Response(JSON.stringify(out));
      }
      return new Response(JSON.stringify(makeDetail()));
    }),
  );
}

function open() {
  render(<MemoryRouter initialEntries={["/tickets/1001"]}><App /></MemoryRouter>);
}

afterEach(() => vi.unstubAllGlobals());

/** Serves the ticket, and an empty list of linked articles. */
const ticketApi = (ticket: ReturnType<typeof makeDetail>) =>
  vi.fn(async (url: string) =>
    new Response(JSON.stringify(url.endsWith("/articles") ? { articles: [] } : ticket)),
  );

describe("ticket page", () => {
  it("shows the conversation in order with notes and changes marked", async () => {
    mockApi();
    open();
    expect(await screen.findByRole("heading", { name: "Wifi drops every afternoon" })).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Conversation" });
    const entries = within(list).getAllByRole("listitem");
    expect(entries).toHaveLength(4);
    expect(entries[0]).toHaveTextContent("The wifi keeps dropping.");
    expect(entries[2]).toHaveClass("kind-note");
    expect(entries[2]).toHaveTextContent("Internal note");
    expect(entries[3]).toHaveTextContent("Maya Brooks changed the status from New to Open");
  });

  it("shows the targets with their time left", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(makeDetail()))));
    render(<MemoryRouter initialEntries={["/tickets/1001"]}><App /></MemoryRouter>);
    const targets = await screen.findByRole("region", { name: "Service targets" });
    expect(targets).toHaveTextContent("Met");
    expect(targets).toHaveTextContent("2 h left");
    expect(targets).toHaveTextContent("Target 4 h");
    expect(screen.queryByText("This ticket is past a target.")).not.toBeInTheDocument();
  });

  it("says when a ticket is past a target", async () => {
    const ticket = makeDetail();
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
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(makeDetail({ status: "Solved", rating })))));
    render(<MemoryRouter initialEntries={["/tickets/1001"]}><App /></MemoryRouter>);
    expect(await screen.findByText("Fixed fast")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "4 out of 5" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /\/satisfaction\/1001$/ })).toBeInTheDocument();
  });

  it("does not show satisfaction on an open ticket", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(makeDetail()))));
    render(<MemoryRouter initialEntries={["/tickets/1001"]}><App /></MemoryRouter>);
    await screen.findByRole("heading", { name: "Wifi drops every afternoon" });
    expect(screen.queryByText("Customer satisfaction")).not.toBeInTheDocument();
  });

  it("says when the ticket does not exist", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
    render(<MemoryRouter initialEntries={["/tickets/9"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent("Not found");
  });

  it("sends a reply and shows the updated conversation", async () => {
    const after = makeDetail({
      timeline: [
        ...makeDetail().timeline,
        { type: "message", id: 9, kind: "reply", author: "Maya Brooks", body: "All fixed now.", created_at: "2026-03-01T10:00:00Z" },
      ],
    });
    mockApi((_url, method) => (method === "POST" ? after : undefined));
    open();
    await screen.findByRole("heading", { name: "Wifi drops every afternoon" });
    expect(screen.getByText("Written as Maya Brooks.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Message"), "All fixed now.");
    await userEvent.click(screen.getByRole("button", { name: "Send reply" }));
    expect(await screen.findByText("All fixed now.", { selector: "p" })).toBeInTheDocument();
    const post = requests.find((r) => r.method === "POST");
    expect(post?.url).toBe("/api/tickets/1001/messages");
    expect(post?.body).toEqual({ kind: "reply", body: "All fixed now." });
    expect(screen.getByLabelText("Message")).toHaveValue("");
  });

  it("adds an internal note and records a customer's answer", async () => {
    mockApi();
    open();
    await screen.findByRole("heading", { name: "Wifi drops every afternoon" });
    await userEvent.click(screen.getByLabelText("Internal note"));
    await userEvent.type(screen.getByLabelText("Message"), "Call them back");
    await userEvent.click(screen.getByRole("button", { name: "Add note" }));
    await userEvent.click(screen.getByLabelText("Customer's answer"));
    await userEvent.type(screen.getByLabelText("Message"), "Still dropping");
    await userEvent.click(screen.getByRole("button", { name: "Record answer" }));
    const kinds = requests.filter((r) => r.method === "POST").map((r) => (r.body as { kind: string }).kind);
    expect(kinds).toEqual(["note", "customer"]);
  });

  it("does not send an empty message", async () => {
    mockApi();
    open();
    await screen.findByRole("heading", { name: "Wifi drops every afternoon" });
    expect(screen.getByRole("button", { name: "Send reply" })).toBeDisabled();
  });

  it("changes status, priority and assignee", async () => {
    mockApi();
    open();
    await screen.findByRole("heading", { name: "Wifi drops every afternoon" });
    await screen.findByRole("option", { name: "Tom Reilly" });
    await userEvent.selectOptions(screen.getByLabelText("Status"), "Solved");
    await userEvent.selectOptions(screen.getByLabelText("Priority"), "Urgent");
    await userEvent.selectOptions(screen.getByLabelText("Assignee"), "Unassigned");
    const patches = requests.filter((r) => r.method === "PATCH");
    expect(patches.map((p) => p.body)).toEqual([
      { status: "Solved" },
      { priority: "Urgent" },
      { assignee_id: null },
    ]);
    expect(patches[0].url).toBe("/api/tickets/1001");
  });
});
