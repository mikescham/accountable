import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { BrowserRouter, Link, NavLink, Route, Routes } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, DashboardData, label, money, write } from "./api";
import { Records, Detail } from "./features/Records";
import { Pipeline } from "./features/Pipeline";
import { Funnel } from "./features/Funnel";
import { NavIcon } from "./features/NavIcon";
import { ThemeToggle } from "./ThemeToggle";
import "./styles.css";

const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
const sections = [
  "Dashboard",
  "Organizations",
  "Contacts",
  "Deals",
  "Pipeline",
];
export function State({
  pending,
  error,
  children,
}: {
  pending: boolean;
  error: Error | null;
  children: React.ReactNode;
}) {
  if (pending) return <p role="status">Loading…</p>;
  if (error)
    return (
      <div role="alert">
        Could not load this view: {error.message}{" "}
        <button onClick={() => window.location.reload()}>Try again</button>
      </div>
    );
  return <>{children}</>;
}
export const formatMonth = (value: string) =>
  new Date(`${value}-01T12:00:00`).toLocaleDateString("en-US", {
    month: "short",
  });
export const formatRevenue = (value: unknown) =>
  `$${Math.round(Number(value) / 100000)}k`;
export const formatMoney = (value: unknown) => money(Number(value));
function Dashboard() {
  const query = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api<DashboardData>("/dashboard"),
  });
  const qc = useQueryClient();
  const done = useMutation({
    mutationFn: (id: string) =>
      write(`/activities/${id}`, "PATCH", { done: true }),
    onSuccess: () => qc.invalidateQueries(),
  });
  const d = query.data;
  const monthLabel = formatMonth;
  const wonMonths = d?.won_months ?? [];
  const firstWonMonth = wonMonths[0];
  const lastWonMonth = wonMonths.at(-1);
  const monthRange =
    firstWonMonth && lastWonMonth
      ? `${monthLabel(firstWonMonth.month)} – ${monthLabel(lastWonMonth.month)} ${lastWonMonth.month.slice(0, 4)}`
      : "";
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  return (
    <State pending={query.isPending} error={query.error}>
      {d && (
        <div className="dashboard-grid">
          <div className="dashboard-main">
            <div className="page-title dashboard-title">
              <h1>Dashboard</h1>
              <span className="dashboard-date">▦ {today}</span>
              <Link className="button" to="/deals?new=1">
                + Add deal
              </Link>
            </div>
            <div className="metrics">
              {[
                ["Open pipeline", money(d.open_value_cents)],
                ["Expected revenue", money(d.expected_cents)],
                ["Open deals", d.open_count],
                ["Overdue follow-ups", d.overdue_count],
              ].map(([name, value], i) => (
                <div className={`metric tone-${i}`} key={name}>
                  <span>{name}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <section className="panel">
              <div className="panel-heading">
                <h2>Current open value by stage</h2>
                <Link to="/pipeline">View pipeline →</Link>
              </div>
              <Funnel stages={d.funnel} />
            </section>
            <div className="charts">
              <section className="panel">
                <h2>
                  Won revenue <small>{monthRange}</small>
                </h2>
                <div className="chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={d.won_months}
                      margin={{ top: 20, right: 5, left: 5, bottom: 0 }}
                    >
                      <CartesianGrid
                        stroke="var(--chart-grid)"
                        strokeDasharray="3 3"
                      />
                      <XAxis
                        dataKey="month"
                        tickFormatter={formatMonth}
                        tick={{ fill: "var(--chart-tick)" }}
                        axisLine={{ stroke: "var(--chart-tick)" }}
                        tickLine={{ stroke: "var(--chart-tick)" }}
                      />
                      <YAxis hide />
                      <Tooltip
                        formatter={formatMoney}
                        contentStyle={{
                          background: "var(--tooltip-surface)",
                          color: "var(--ink)",
                          borderColor: "var(--control-border)",
                        }}
                        cursor={{ fill: "var(--row-hover)" }}
                      />
                      <Bar
                        isAnimationActive={false}
                        dataKey="value_cents"
                        name="Revenue"
                        fill="var(--info)"
                        radius={[5, 5, 0, 0]}
                      >
                        <LabelList
                          dataKey="value_cents"
                          position="top"
                          formatter={formatRevenue}
                          fill="var(--chart-label)"
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="chart-values sr-only">
                  {d.won_months.map((m) => (
                    <span key={m.month}>
                      {m.month}: {money(m.value_cents)}
                    </span>
                  ))}
                </div>
              </section>
              <section className="panel">
                <h2>
                  Deals won <small>{monthRange}</small>
                </h2>
                <div className="chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={d.won_months}
                      margin={{ top: 20, right: 8, left: 8, bottom: 0 }}
                    >
                      <CartesianGrid
                        stroke="var(--chart-grid)"
                        strokeDasharray="3 3"
                      />
                      <XAxis
                        dataKey="month"
                        tickFormatter={formatMonth}
                        tick={{ fill: "var(--chart-tick)" }}
                        axisLine={{ stroke: "var(--chart-tick)" }}
                        tickLine={{ stroke: "var(--chart-tick)" }}
                      />
                      <YAxis
                        hide
                        allowDecimals={false}
                        domain={[0, "dataMax + 1"]}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "var(--tooltip-surface)",
                          color: "var(--ink)",
                          borderColor: "var(--control-border)",
                        }}
                        cursor={{ stroke: "var(--chart-grid)" }}
                      />
                      <Line
                        isAnimationActive={false}
                        dataKey="count"
                        name="Deals won"
                        stroke="var(--chart-line)"
                        strokeWidth={3}
                        dot={{ fill: "var(--surface)" }}
                      >
                        <LabelList
                          dataKey="count"
                          position="top"
                          fill="var(--chart-label)"
                        />
                      </Line>
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="chart-values sr-only">
                  {d.won_months.map((m) => (
                    <span key={m.month}>
                      {m.month}: {m.count} won
                    </span>
                  ))}
                </div>
              </section>
            </div>
          </div>
          <aside>
            <section className="panel">
              <h2>Follow-ups</h2>
              {(["overdue", "upcoming"] as const).map((group) => (
                <div key={group} className={`task-group task-group-${group}`}>
                  <h3>
                    {label(group)}{" "}
                    <span className="badge">{d[group].length}</span>
                  </h3>
                  {d[group].length === 0 && <p>Nothing {group}.</p>}
                  {d[group].map((item) => (
                    <div className="task" key={item.id}>
                      <button
                        aria-label={`Mark ${item.description} done`}
                        onClick={() => done.mutate(item.id)}
                      >
                        ✓
                      </button>
                      <div>
                        <b>{item.description}</b>
                        <br />
                        <Link
                          to={`/${item.subject_type === "deal" ? "deals" : "contacts"}/${item.subject_id}`}
                        >
                          {item.subject_name}
                        </Link>{" "}
                        {item.subject_archived && (
                          <span className="badge">Archived</span>
                        )}
                      </div>
                      <time dateTime={item.follow_up_date ?? undefined}>
                        {item.follow_up_date ===
                        new Date().toLocaleDateString("en-CA")
                          ? "Today"
                          : new Date(
                              `${item.follow_up_date ?? ""}T12:00:00`,
                            ).toLocaleDateString("en-US", {
                              month: "short",
                              day: "2-digit",
                            })}
                      </time>
                    </div>
                  ))}
                </div>
              ))}
              {done.error && (
                <p role="alert">
                  Could not complete follow-up: {done.error.message}
                </p>
              )}
            </section>
            <section className="panel">
              <h2>Recent activity</h2>
              {d.recent_activity.length === 0 && <p>No recent activity.</p>}
              {d.recent_activity.slice(0, 4).map((item) => (
                <div className="event" key={`${item.entry_type}-${item.id}`}>
                  <Link
                    to={`/${item.subject_type === "deal" ? "deals" : "contacts"}/${item.subject_id}`}
                  >
                    {item.subject_name}
                  </Link>
                  {item.subject_archived && (
                    <span className="badge">Archived</span>
                  )}
                  <p>
                    {item.entry_type === "stage_event"
                      ? `Moved from ${label(item.previous_stage ?? "")} to ${label(item.new_stage ?? "")}`
                      : item.description}
                  </p>
                  <small>
                    {new Date(item.occurred_at ?? "").toLocaleString()}
                  </small>
                </div>
              ))}
            </section>
          </aside>
        </div>
      )}
    </State>
  );
}
export function Shell() {
  return (
    <>
      <header>
        <Link className="brand" to="/">
          <span>◢</span> Accountable
        </Link>
        <nav aria-label="Main navigation">
          {sections.map((section, i) => (
            <NavLink
              key={section}
              to={i ? `/${section.toLowerCase()}` : "/"}
              end={i === 0}
            >
              <NavIcon index={i} />
              {section}
            </NavLink>
          ))}
        </nav>
        <ThemeToggle />
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/pipeline" element={<Pipeline />} />
          {(["organizations", "contacts", "deals"] as const).map((kind) => (
            <Route key={kind} path={`/${kind}`}>
              <Route index element={<Records kind={kind} />} />
              <Route path=":id" element={<Detail kind={kind} />} />
            </Route>
          ))}
        </Routes>
      </main>
    </>
  );
}
export default function App() {
  return (
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
