import type { TimelineEntry } from "../api";
import { EVENT_LABELS, STATUS_LABELS } from "../lib/labels";
import { Icon } from "./Icon";

export function Timeline({ entries, label = "Ticket timeline" }: { entries: readonly TimelineEntry[]; label?: string }) {
  const sorted = [...entries].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.kind.localeCompare(b.kind) || a.id - b.id);
  if (!sorted.length) return <p role="status">No timeline entries yet.</p>;

  return (
    <ol className="timeline" aria-label={label}>
      {sorted.map((entry) => {
        const isComment = entry.kind === "COMMENT";
        const internal = entry.visibility === "ADMIN_ONLY";
        const actor = isComment ? entry.author : entry.actor;
        const date = new Date(entry.created_at);
        const fullTime = date.toLocaleString();
        const compactTime = date.toLocaleString(undefined, {
          month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
        });
        const className = `timeline-item ${isComment ? "timeline-comment" : "timeline-event"}${internal ? " timeline-internal" : ""}`;

        return (
          <li key={`${entry.kind}-${entry.id}`} className={className}>
            <span className="timeline-marker" aria-hidden="true" />
            {isComment ? (
              <div className="timeline-content">
                <div className="timeline-meta">
                  <strong>{actor.name}</strong>
                  <time dateTime={entry.created_at}>{fullTime}</time>
                  {internal && <span className="tag tag-internal">Internal note</span>}
                </div>
                <p className="timeline-comment-body">{entry.body}</p>
              </div>
            ) : (
              <div className="timeline-content">
                <details className="timeline-disclosure">
                  <summary className="timeline-event-line">
                    <strong>{EVENT_LABELS[entry.type]}</strong>
                    <time dateTime={entry.created_at} title={fullTime}>{compactTime}</time>
                    <Icon name="chevron-down" />
                  </summary>
                  <div className="timeline-event-details">
                    <span>{actor.name}</span>
                    <span className="mono">{fullTime}</span>
                    {internal && <span className="tag tag-internal">Internal note</span>}
                    <span className="timeline-transition">
                      {entry.from_status ? `${STATUS_LABELS[entry.from_status]} → ` : ""}{STATUS_LABELS[entry.to_status]}
                    </span>
                  </div>
                </details>
                {entry.note && <p className="timeline-note">{entry.note}</p>}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
