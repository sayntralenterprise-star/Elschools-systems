import { useEffect, useState, type FormEvent } from "react";
import { CalendarPlus, Check } from "lucide-react";
import {
  empApi,
  formatEmpError,
  hasPermission,
  type AuthSession,
  type CalendarOverview,
} from "../../services/ipc";

interface CalendarViewProps {
  session: AuthSession;
  onCalendarUpdated: () => void;
}

export function CalendarView({
  session,
  onCalendarUpdated,
}: CalendarViewProps) {
  const [calendar, setCalendar] = useState<CalendarOverview>({
    years: [],
    terms: [],
  });
  const [yearName, setYearName] = useState("");
  const [yearStart, setYearStart] = useState("2027-02-01");
  const [yearEnd, setYearEnd] = useState("2027-12-03");

  const [selectedYearId, setSelectedYearId] = useState("");
  const [termName, setTermName] = useState("");
  const [termSeq, setTermSeq] = useState(2);
  const [termStart, setTermStart] = useState("2026-05-25");
  const [termEnd, setTermEnd] = useState("2026-08-21");

  const [error, setError] = useState<string | null>(null);
  const canManage = hasPermission(session, "calendar.manage");

  async function refresh() {
    try {
      const data = await empApi.listCalendar();
      setCalendar(data);
      if (!selectedYearId && data.years[0]) {
        setSelectedYearId(data.years[0].id);
      }
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateYear(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await empApi.createYear(yearName, yearStart, yearEnd);
      setYearName("");
      setSelectedYearId(created.id);
      await refresh();
      onCalendarUpdated();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleCreateTerm(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await empApi.createTerm(
        selectedYearId,
        termName,
        termSeq,
        termStart,
        termEnd,
      );
      setTermName("");
      await refresh();
      onCalendarUpdated();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleActivate(academicYearId: string, termId: string) {
    setError(null);
    try {
      await empApi.setActivePeriod(academicYearId, termId);
      await refresh();
      onCalendarUpdated();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Multi-Year Academic Calendar (FR-002)
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Configure academic years, terms or semesters, and the active teaching
          period.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
          {error}
        </div>
      )}

      {canManage && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleCreateYear}
            className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <CalendarPlus className="w-4 h-4 text-teal-600" />
              <span>Add Academic Year</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="e.g. 2027"
                value={yearName}
                onChange={(e) => setYearName(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="date"
                required
                value={yearStart}
                onChange={(e) => setYearStart(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="date"
                required
                value={yearEnd}
                onChange={(e) => setYearEnd(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium"
            >
              Create Academic Year
            </button>
          </form>

          <form
            onSubmit={handleCreateTerm}
            className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold text-slate-900">
              Add Term / Semester
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                required
                value={selectedYearId}
                onChange={(e) => setSelectedYearId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {calendar.years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="e.g. Term 2"
                value={termName}
                onChange={(e) => setTermName(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={1}
                max={6}
                required
                value={termSeq}
                onChange={(e) => setTermSeq(Number(e.target.value))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="date"
                  required
                  value={termStart}
                  onChange={(e) => setTermStart(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                />
                <input
                  type="date"
                  required
                  value={termEnd}
                  onChange={(e) => setTermEnd(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={!selectedYearId}
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-medium"
            >
              Create Term / Semester
            </button>
          </form>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Academic Year</th>
              <th className="px-4 py-3">Term / Semester</th>
              <th className="px-4 py-3">Dates</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {calendar.terms.map((t) => {
              const year = calendar.years.find(
                (y) => y.id === t.academic_year_id,
              );
              return (
                <tr key={t.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {year?.name ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    {t.name} (#{t.sequence_no})
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {t.start_date} to {t.end_date}
                  </td>
                  <td className="px-4 py-3">
                    {t.is_active ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                        <Check className="w-3 h-3" /> Active
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">Inactive</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canManage && !t.is_active && (
                      <button
                        type="button"
                        onClick={() =>
                          handleActivate(t.academic_year_id, t.id)
                        }
                        className="px-3 py-1 rounded border border-slate-300 text-xs font-medium hover:bg-slate-50"
                      >
                        Set Active
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
