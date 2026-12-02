import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { api, type TicketStatus, type TicketSummary } from "../../api";
import { DeniedPage } from "../../app/StatePages";
import { DataTable, Pagination, PriorityBadge, StatusBadge, type TableColumn } from "../../components";
import { classify } from "../../lib/errors";
import { STATUS_LABELS, STATUS_ORDER } from "../../lib/labels";
import { queryKeys } from "../../lib/queryClient";

const PRIMARY_STATUSES: readonly TicketStatus[] = ["ASSIGNED", "IN_PROGRESS", "PENDING_CONFIRMATION", "CLOSED"];
const OTHER_STATUSES = STATUS_ORDER.filter((status) => !PRIMARY_STATUSES.includes(status));
const columns: TableColumn<TicketSummary>[] = [
  { key: "ticket", label: "Ticket", className: "cell-primary", render: (ticket) => <><Link to={`/tickets/${ticket.id}`}>{ticket.title}</Link><p className="page-sub ticket-code">{ticket.code}</p></> },
  { key: "status", label: "Status", render: (ticket) => <StatusBadge status={ticket.status} /> },
  { key: "location", label: "Location", render: (ticket) => <span className="mono">{ticket.location_label_snapshot}</span> },
  { key: "priority", label: "Priority", render: (ticket) => <PriorityBadge priority={ticket.priority} /> },
  { key: "created", label: "Reported", render: (ticket) => <time dateTime={ticket.created_at}>{new Date(ticket.created_at).toLocaleString()}</time> },
];

/** The server derives assignment visibility from the session, before pagination. */
export function MyAssignmentsPage() {
  const [status, setStatus] = useState<TicketStatus | "">("");
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const params = { status: status || undefined, cursor: cursors.at(-1) ?? undefined, limit: 20 };
  const query = useQuery({
    queryKey: queryKeys.tickets.list(params),
    queryFn: ({ signal }) => api.listTickets(params, signal),
  });
  const error = query.error ? classify(query.error) : undefined;

  if (error?.kind === "permission") return <DeniedPage />;

  const applyStatus = (nextStatus: TicketStatus | "") => {
    setStatus(nextStatus);
    setCursors([null]);
  };
  const otherStatus = status && OTHER_STATUSES.includes(status) ? status : null;

  return <div className="page">
    <header className="page-head"><div>
      <h1>My assignments</h1>
      <p className="page-sub">Repairs assigned to you, newest reports first. Select a ticket to view its details.</p>
    </div></header>
    <div className="assignment-filters" role="group" aria-label="Filter my assignments" aria-busy={query.isFetching}>
      <div className="status-segments">
        <button type="button" aria-pressed={status === ""} disabled={query.isFetching} onClick={() => applyStatus("")}>All</button>
        {PRIMARY_STATUSES.map((value) => (
          <button key={value} type="button" aria-pressed={status === value} disabled={query.isFetching} onClick={() => applyStatus(value)}>
            {STATUS_LABELS[value]}
          </button>
        ))}
      </div>
      <details className="status-extra">
        <summary className={otherStatus ? "status-extra-selected" : undefined}>
          {otherStatus ? STATUS_LABELS[otherStatus] : "Other statuses"}
        </summary>
        <div className="status-extra-options">
          {OTHER_STATUSES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={status === value}
              disabled={query.isFetching}
              onClick={(event) => {
                const disclosure = event.currentTarget.closest("details");
                applyStatus(value);
                if (disclosure) {
                  disclosure.open = false;
                  disclosure.querySelector("summary")?.focus();
                }
              }}
            >
              {STATUS_LABELS[value]}
            </button>
          ))}
        </div>
      </details>
    </div>
    <DataTable rows={query.data?.items ?? []} columns={columns} rowKey={(ticket) => ticket.id}
      caption="My assigned tickets" loading={query.isPending} error={error?.message}
      onRetry={() => { void query.refetch(); }}
      emptyMessage={status ? "No assigned tickets match this status." : "No tickets are assigned to you yet."} />
    <Pagination nextCursor={query.data?.next_cursor ?? null} hasPrevious={cursors.length > 1}
      onNext={(cursor) => setCursors([...cursors, cursor])} onPrevious={() => setCursors(cursors.slice(0, -1))} busy={query.isFetching} />
  </div>;
}
