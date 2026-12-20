import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fetchDashboard } from "../api";
import { formatHours, formatWeek } from "../format";
import type { Dashboard } from "../types";

const SEA_GREEN = "#06D6A0";
const MARIGOLD = "#FFC145";
const CORAL = "#F78C6B";
const CERULEAN = "#118AB2";
const RASPBERRY = "#EF476F";
const MUTED = "#5a7480";

const axisProps = { tick: { fill: MUTED, fontSize: 12 }, tickLine: false, axisLine: false } as const;
const tooltipProps = {
  contentStyle: { borderRadius: 10, border: "none", boxShadow: "0 4px 18px rgb(7 59 76 / 0.18)" },
  cursor: { fill: "rgb(7 59 76 / 0.05)" },
} as const;

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="panel tile">
      <span className="tile-label">{label}</span>
      <span className="tile-value">{value}</span>
      <span className="tile-note">{note}</span>
    </div>
  );
}

function ChartPanel({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="panel chart-panel">
      <h2>{title}</h2>
      <p className="muted chart-note">{note}</p>
      <div className="chart">{children}</div>
    </section>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchDashboard()
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p role="alert" className="error">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;

  const { summary } = data;
  const weekly = data.weekly.map((w) => ({ ...w, label: formatWeek(w.week_start) }));
  const times = data.response_times.map((r) => ({
    priority: r.priority,
    "First reply": r.median_first_reply_hours ?? 0,
    "Solved": r.median_solve_hours ?? 0,
  }));
  const breaches = data.breaches.map((b) => ({
    priority: b.priority,
    "First reply": b.first_reply,
    "Solving": b.solve,
  }));

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">How support is going over the last 13 weeks.</p>
        </div>
      </header>

      <div className="tiles">
        <Tile label="Tickets" value={String(summary.total_tickets)} note={`${summary.open_tickets} not solved yet`} />
        <Tile label="Median first reply" value={formatHours(summary.median_first_reply_hours)} note="All priorities" />
        <Tile label="Median time to solve" value={formatHours(summary.median_solve_hours)} note="Solved tickets" />
        <Tile
          label="Breached tickets"
          value={String(summary.breached_tickets)}
          note="Past a reply or solve target"
        />
        <Tile
          label="Satisfaction"
          value={summary.average_rating === null ? "No ratings" : `${summary.average_rating.toFixed(1)} / 5`}
          note={`${summary.rating_count} ratings`}
        />
      </div>

      <div className="chart-grid">
        <ChartPanel title="Ticket volume by week" note="Tickets created each week.">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={weekly} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#e3ebed" />
              <XAxis dataKey="label" {...axisProps} />
              <YAxis allowDecimals={false} {...axisProps} />
              <Tooltip {...tooltipProps} />
              <Bar dataKey="tickets" name="Tickets" fill={SEA_GREEN} radius={[6, 6, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>

        <ChartPanel title="Satisfaction over time" note="Average rating from 1 to 5, by the week it was given.">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={weekly} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#e3ebed" />
              <XAxis dataKey="label" {...axisProps} />
              <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} {...axisProps} />
              <Tooltip {...tooltipProps} />
              <Line
                type="monotone"
                dataKey="average_rating"
                name="Average rating"
                stroke={CERULEAN}
                strokeWidth={3}
                dot={{ r: 4, fill: CERULEAN, strokeWidth: 0 }}
                connectNulls
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartPanel>

        <ChartPanel title="Median time by priority" note="Hours from creation to first reply and to solved.">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={times} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#e3ebed" />
              <XAxis dataKey="priority" {...axisProps} />
              <YAxis {...axisProps} unit=" h" />
              <Tooltip {...tooltipProps} formatter={(value) => formatHours(Number(value))} />
              <Legend iconType="circle" />
              <Bar dataKey="First reply" fill={SEA_GREEN} radius={[6, 6, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="Solved" fill={MARIGOLD} radius={[6, 6, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>

        <ChartPanel title="SLA breaches by priority" note="Tickets past the reply or solve target.">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={breaches} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#e3ebed" />
              <XAxis dataKey="priority" {...axisProps} />
              <YAxis allowDecimals={false} {...axisProps} />
              <Tooltip {...tooltipProps} />
              <Legend iconType="circle" />
              <Bar dataKey="First reply" fill={CORAL} radius={[6, 6, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="Solving" fill={RASPBERRY} radius={[6, 6, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>
      </div>
    </>
  );
}
