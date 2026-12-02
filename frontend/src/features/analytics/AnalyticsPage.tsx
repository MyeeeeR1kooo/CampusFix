import { useQuery } from "@tanstack/react-query";

import { api, type Analytics, type Category, type TicketStatus } from "../../api";
import { classify } from "../../lib/errors";
import { CATEGORY_LABELS, STATUS_LABELS, STATUS_TONES, isTerminal, type Tone } from "../../lib/labels";
import { queryKeys } from "../../lib/queryClient";

type DistributionItem = { count: number; [key: string]: string | number };

function Distribution({ id, title, items, label, tone }: {
  id: string;
  title: string;
  items: readonly DistributionItem[];
  label: (item: DistributionItem) => string;
  tone?: (item: DistributionItem) => Tone;
}) {
  const maximum = Math.max(0, ...items.map((item) => item.count));
  return (
    <section className={`card distribution-card distribution-${id}`} aria-labelledby={`distribution-${id}`}>
      <h2 id={`distribution-${id}`}>{title}</h2>
      {items.length === 0 ? <p className="muted" role="status">No data yet.</p> : (
        <ul className="distribution">
          {items.map((item) => (
            <li className="distribution-row" key={label(item)}>
              <span className="distribution-label">
                {tone && <span className={`distribution-dot badge-${tone(item)}`} aria-hidden="true" />}
                {label(item)}
              </span>
              <span className="distribution-bar" aria-hidden="true">
                <span className="distribution-fill" style={{ width: `${maximum ? (item.count / maximum) * 100 : 0}%` }} />
              </span>
              <span className="distribution-count">{item.count}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function durationLabel(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} sec`;
  const minutes = seconds / 60;
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = minutes / 60;
  if (hours < 24) return `${hours.toFixed(1)} hr`;
  return `${(hours / 24).toFixed(1)} days`;
}

function Trend({ data }: { data: Analytics["daily_trend"] }) {
  const maximum = Math.max(10, ...data.flatMap((day) => [day.created_count, day.closed_count]));
  const ticks = maximum > 1 ? [0, Math.floor(maximum / 2), maximum] : [0, maximum];
  const tickInterval = Math.max(2, Math.ceil(data.length / 5));

  return (
    <section className="card trend-card" aria-labelledby="trend-heading">
      <div className="trend-heading">
        <h2 id="trend-heading">30-day trend</h2>
        <div className="trend-legend">
          <span><i className="trend-bar-created" aria-hidden="true" />Created</span>
          <span><i className="trend-bar-closed" aria-hidden="true" />Closed</span>
        </div>
      </div>
      {data.length === 0 ? <p className="muted" role="status">No trend data yet.</p> : (
        <div className="trend-chart" role="group" aria-label="Daily created and closed tickets">
          <div className="trend-scale" aria-hidden="true">
            {ticks.map((tick) => <span key={tick} style={{ bottom: `${(tick / maximum) * 100}%` }}>{tick}</span>)}
          </div>
          <div className="trend-plot" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
            {ticks.map((tick) => <span className="trend-gridline" key={tick} style={{ bottom: `${(tick / maximum) * 100}%` }} aria-hidden="true" />)}
            {data.map((day, index) => (
              <div
                className="trend-day"
                key={day.date}
                role="group"
                tabIndex={0}
                aria-label={`${day.created_count} created, ${day.closed_count} closed`}
                aria-description={day.date}
              >
                <div className="trend-pair" aria-hidden="true">
                  <span className="trend-bar trend-bar-created" style={{ height: `${(day.created_count / maximum) * 100}%` }} />
                  <span className="trend-bar trend-bar-closed" style={{ height: `${(day.closed_count / maximum) * 100}%` }} />
                </div>
                {(index % tickInterval === 0 || index === data.length - 1) && (
                  <time className="trend-date" dateTime={day.date} aria-hidden="true">{day.date.slice(5).replace("-", "/")}</time>
                )}
                <div
                  className="trend-tooltip"
                  aria-hidden="true"
                  style={{ left: `clamp(${-index * 100}%, calc(50% - 4.5rem), calc(${(data.length - index) * 100}% - 9rem))` }}
                >
                  <time dateTime={day.date}>{day.date}</time>
                  <span>Created <b>{day.created_count}</b></span>
                  <span>Closed <b>{day.closed_count}</b></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function AnalyticsPage() {
  const query = useQuery({ queryKey: queryKeys.analytics(), queryFn: ({ signal }) => api.getAnalytics(signal) });
  if (query.isPending) return <div className="page"><h1>Statistics</h1><p role="status">Loading statistics…</p></div>;
  if (query.error) return <div className="page"><h1>Statistics</h1><div role="alert"><p>{classify(query.error).message}</p><button type="button" onClick={() => { void query.refetch(); }}>Retry</button></div></div>;
  const analytics = query.data;

  return (
    <div className="page analytics-page">
      <header className="page-head">
        <div><h1>Statistics</h1><p className="page-sub">Live ticket totals and activity from the database.</p></div>
      </header>
      <div className="metric-strip">
        <section className="metric">
          <h2>Current backlog</h2>
          <p className="metric-value">{analytics.backlog_count}</p>
          <p className="metric-note">All non-terminal tickets</p>
        </section>
        <section className="metric">
          <h2>Average time to close</h2>
          <p className="metric-value">{durationLabel(analytics.average_close_seconds)}</p>
          <p className="metric-note">From creation to closure, including confirmation</p>
        </section>
      </div>
      <Trend data={analytics.daily_trend} />
      <div className="distribution-grid">
        <Distribution
          id="status" title="By status" items={analytics.by_status}
          label={(item) => STATUS_LABELS[item.status as TicketStatus]}
          tone={(item) => {
            const status = item.status as TicketStatus;
            return isTerminal(status) ? "muted" : STATUS_TONES[status];
          }}
        />
        <Distribution id="category" title="By category" items={analytics.by_category} label={(item) => CATEGORY_LABELS[item.category as Category]} />
        <Distribution id="building" title="By building" items={analytics.by_building} label={(item) => String(item.building)} />
      </div>
    </div>
  );
}
