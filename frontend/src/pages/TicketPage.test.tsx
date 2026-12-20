import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../App";
import { makeTicket } from "../test/fixtures";

afterEach(() => vi.unstubAllGlobals());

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

  it("says when the ticket does not exist", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
    render(<MemoryRouter initialEntries={["/tickets/9"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent("Not found");
  });
});
