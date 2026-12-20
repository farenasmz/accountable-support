import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import App from "../App";
import { articleSummaries, makeDetail } from "../test/fixtures";

afterEach(() => vi.unstubAllGlobals());

const full = { ...articleSummaries[0], body: "Open the admin page.\n\nChoose Reset password.", created_at: "2026-03-01T09:00:00Z", tickets: [
  { id: 1001, subject: "Wifi drops every afternoon", status: "Open", priority: "High", created_at: "2026-03-01T09:00:00Z", organization: { name: "Harbor & Pine" } },
] };

let calls: { url: string; method: string; body?: unknown }[] = [];
let linked: typeof articleSummaries = [];

function mockApi() {
  calls = [];
  linked = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url: String(input), method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
      if (input.startsWith("/api/articles?")) {
        const q = new URLSearchParams(input.split("?")[1]).get("q") ?? "";
        const list = articleSummaries.filter((a) => a.title.toLowerCase().includes(q.toLowerCase()));
        return json({ articles: list, total: list.length, categories: ["Accounts", "Booking system"] });
      }
      if (input === "/api/articles" && method === "POST") return json({ ...full, id: 16 }, 201);
      if (input === "/api/articles/1" && method === "PUT") return json({ ...full, ...JSON.parse(String(init?.body)) });
      if (input === "/api/articles/1" || input === "/api/articles/16") return json(full);
      if (input === "/api/tickets/1001") return json(makeDetail());
      if (input === "/api/tickets/1001/articles") return json({ articles: linked });
      if (input === "/api/tickets/1001/articles/2") {
        linked = method === "PUT" ? [articleSummaries[1]] : [];
        return json({ articles: linked });
      }
      return json({}, 404);
    }),
  );
}

function renderApp(path: string) {
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
}

describe("knowledge base", () => {
  it("lists articles and searches them", async () => {
    mockApi();
    renderApp("/knowledge");
    expect(await screen.findByRole("link", { name: "Resetting a staff password" })).toBeInTheDocument();
    expect(screen.getByText(/linked to 2 tickets/)).toBeInTheDocument();
    await userEvent.type(screen.getByRole("searchbox"), "double");
    expect(await screen.findByText("1 article match your search")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Resetting a staff password" })).not.toBeInTheDocument();
    expect(calls.some((c) => c.url.includes("q=double"))).toBe(true);
  });

  it("shows an article with its linked tickets", async () => {
    mockApi();
    renderApp("/knowledge/1");
    expect(await screen.findByRole("heading", { name: "Resetting a staff password" })).toBeInTheDocument();
    expect(screen.getByText(/Choose Reset password/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Wifi drops every afternoon" })).toHaveAttribute("href", "/tickets/1001");
  });

  it("edits an article", async () => {
    mockApi();
    renderApp("/knowledge/1");
    await userEvent.click(await screen.findByRole("button", { name: "Edit article" }));
    const title = screen.getByLabelText("Title");
    await userEvent.clear(title);
    await userEvent.type(title, "Resetting a password");
    await userEvent.click(screen.getByRole("button", { name: "Save article" }));
    expect(await screen.findByRole("heading", { name: "Resetting a password" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Article saved");
    expect(calls.find((c) => c.method === "PUT")?.body).toMatchObject({ title: "Resetting a password", category: "Accounts" });
  });

  it("asks for every field when writing a new article", async () => {
    mockApi();
    renderApp("/knowledge/new");
    await userEvent.click(await screen.findByRole("button", { name: "Save article" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Add a title");
    await userEvent.type(screen.getByLabelText("Title"), "Backups");
    await userEvent.click(screen.getByRole("button", { name: "Save article" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Add a category");
    await userEvent.type(screen.getByLabelText("Category"), "Devices");
    await userEvent.type(screen.getByLabelText("Article"), "Plug in the drive.");
    await userEvent.click(screen.getByRole("button", { name: "Save article" }));
    expect(await screen.findByRole("heading", { name: "Resetting a staff password" })).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({ title: "Backups", category: "Devices", body: "Plug in the drive." });
  });
});

describe("articles on a ticket", () => {
  it("searches the articles, links one and unlinks it", async () => {
    mockApi();
    renderApp("/tickets/1001");
    expect(await screen.findByText("No articles linked to this ticket.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Link an article" }));
    await userEvent.type(screen.getByRole("searchbox"), "double");
    await userEvent.click(await screen.findByRole("button", { name: "Link Fixing double bookings" }));
    expect(await screen.findByRole("button", { name: "Unlink Fixing double bookings" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Fixing double bookings" })).toHaveAttribute("href", "/knowledge/2");
    await userEvent.click(screen.getByRole("button", { name: "Unlink Fixing double bookings" }));
    expect(await screen.findByText("No articles linked to this ticket.")).toBeInTheDocument();
  });
});
