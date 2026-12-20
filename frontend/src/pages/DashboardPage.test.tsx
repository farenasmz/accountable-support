import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../App";
import type { Dashboard } from "../types";

vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts");
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div data-testid="chart">{children}</div>,
  };
});

const dashboard: Dashboard = {
  generated_at: "2026-03-10T12:00:00Z",
  summary: {
    total_tickets: 150,
    open_tickets: 40,
    median_first_reply_hours: 2.5,
    median_solve_hours: 30,
    breached_tickets: 12,
    average_rating: 4.2,
    rating_count: 80,
  },
  weekly: [
    { week_start: "2026-03-02", tickets: 11, breached: 2, average_rating: 4.5, rating_count: 6 },
    { week_start: "2026-03-09", tickets: 9, breached: 1, average_rating: null, rating_count: 0 },
  ],
  response_times: ["Low", "Normal", "High", "Urgent"].map((priority) => ({
    priority: priority as Dashboard["response_times"][number]["priority"],
    median_first_reply_hours: 3,
    median_solve_hours: 20,
    first_reply_target_hours: 4,
    solve_target_hours: 24,
  })),
  breaches: ["Low", "Normal", "High", "Urgent"].map((priority) => ({
    priority: priority as Dashboard["breaches"][number]["priority"],
    first_reply: 1,
    solve: 2,
  })),
};

it("shows the figures and the charts", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(dashboard))));
  render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <App />
    </MemoryRouter>,
  );
  expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  expect(screen.getByText("150")).toBeInTheDocument();
  expect(screen.getByText("2.5 h")).toBeInTheDocument();
  expect(screen.getByText("30 h")).toBeInTheDocument();
  expect(screen.getByText("12")).toBeInTheDocument();
  expect(screen.getByText("4.2 / 5")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Ticket volume by week" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Satisfaction over time" })).toBeInTheDocument();
  expect(screen.getAllByTestId("chart")).toHaveLength(4);
});

it("shows an error when the server can't be reached", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("down"))));
  render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <App />
    </MemoryRouter>,
  );
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not reach the server");
});
