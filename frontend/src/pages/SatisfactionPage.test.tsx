import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import App from "../App";

afterEach(() => vi.unstubAllGlobals());

const solved = { id: 1001, subject: "Wifi drops", contact_name: "Sam Carter", assignee_name: "Maya Brooks", rating: null };

function open() {
  render(<MemoryRouter initialEntries={["/satisfaction/1001"]}><App /></MemoryRouter>);
}

describe("satisfaction page", () => {
  it("sends the rating and comment", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === "POST"
        ? new Response(JSON.stringify({ score: 4, comment: "Quick", created_at: "2026-03-02T10:00:00Z" }), { status: 201 })
        : new Response(JSON.stringify(solved)),
    );
    vi.stubGlobal("fetch", fetchMock);
    open();
    await screen.findByRole("heading", { name: "How did we do?" });
    await userEvent.click(screen.getByLabelText(/^4/));
    await userEvent.type(screen.getByLabelText("Comment (optional)"), "Quick");
    await userEvent.click(screen.getByRole("button", { name: "Send rating" }));
    expect(await screen.findByRole("heading", { name: "Thank you for your feedback" })).toBeInTheDocument();
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST")!;
    expect(JSON.parse(post[1]!.body as string)).toEqual({ rating: 4, comment: "Quick" });
  });

  it("asks for a rating before sending", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(solved))));
    open();
    await userEvent.click(await screen.findByRole("button", { name: "Send rating" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a rating");
  });

  it("shows an earlier rating instead of the form", async () => {
    const rated = { ...solved, rating: { score: 5, comment: "Great", created_at: "2026-03-02T10:00:00Z" } };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(rated))));
    open();
    expect(await screen.findByRole("heading", { name: "You've already rated this ticket" })).toBeInTheDocument();
    expect(screen.getByText("Great")).toBeInTheDocument();
  });

  it("says when the ticket is not solved", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn't find");
  });
});
