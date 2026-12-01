import { useEffect, useState } from "react";
import {
  empApi,
  formatEmpError,
  type AuditEventView,
  type ChangeJournalStats,
} from "../../services/ipc";

export function AuditLogView() {
  const [events, setEvents] = useState<AuditEventView[]>([]);
  const [filter, setFilter] = useState("all");
  const [stats, setStats] = useState<ChangeJournalStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [ev, st] = await Promise.all([
          empApi.listAuditEvents(filter, 100),
          empApi.getChangeJournalStats(),
        ]);
        if (active) {
          setEvents(ev);
          setStats(st);
        }
      } catch (err) {
        if (active) setError(formatEmpError(err));
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Immutable Audit Log & Sync Journal (FR-005, FR-006)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Append-only records protected by SQLite immutability triggers.
          </p>
        </div>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="all">All Event Types</option>
          <option value="create">Create</option>
          <option value="update">Update</option>
          <option value="login">Login</option>
          <option value="login_failed">Failed Login</option>
          <option value="export">Export</option>
          <option value="restore">Restore</option>
        </select>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
          {error}
        </div>
      )}

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          <div className="bg-white rounded-lg border border-slate-200 p-3">
            <div className="text-xs text-slate-500">Change Log Total</div>
            <div className="text-lg font-semibold">{stats.total_entries}</div>
          </div>
          <div className="bg-white rounded-lg border border-slate-200 p-3">
            <div className="text-xs text-slate-500">Pending Sync</div>
            <div className="text-lg font-semibold text-teal-700">
              {stats.pending_entries}
            </div>
          </div>
          <div className="bg-white rounded-lg border border-slate-200 p-3">
            <div className="text-xs text-slate-500">Acked</div>
            <div className="text-lg font-semibold">{stats.acked_entries}</div>
          </div>
          <div className="bg-white rounded-lg border border-slate-200 p-3">
            <div className="text-xs text-slate-500">Conflicts</div>
            <div className="text-lg font-semibold">{stats.conflict_entries}</div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Timestamp (UTC)</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {events.map((ev) => (
              <tr key={ev.id}>
                <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                  {ev.occurred_at}
                </td>
                <td className="px-4 py-2.5 text-xs font-medium">
                  {ev.actor_username}
                </td>
                <td className="px-4 py-2.5">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-xs font-medium">
                    {ev.event_type}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-xs text-slate-700">
                  {ev.entity_type}
                </td>
                <td className="px-4 py-2.5 font-mono text-xs text-slate-600 max-w-md truncate">
                  {ev.summary_json}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
