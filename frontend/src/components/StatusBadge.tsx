import type { Priority, TicketStatus } from "../api";
import { PRIORITY_LABELS, STATUS_LABELS, STATUS_TONES, isTerminal } from "../lib/labels";

export function StatusBadge({ status }: { status: TicketStatus }) {
  const tone = isTerminal(status) ? "muted" : STATUS_TONES[status];
  return <span className={`badge badge-${tone}`}><span className="badge-dot" aria-hidden="true" />{STATUS_LABELS[status]}</span>;
}

export function PriorityBadge({ priority }: { priority: Priority | null }) {
  return <span className={`badge ${priority ? `badge-priority-${priority.toLowerCase()}` : "badge-unreviewed"}`}>
    {priority === "HIGH" && <span className="badge-dot" aria-hidden="true" />}
    {priority ? PRIORITY_LABELS[priority] : "Not reviewed"}
  </span>;
}
