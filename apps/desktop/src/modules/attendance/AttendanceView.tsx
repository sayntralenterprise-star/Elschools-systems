import { useEffect, useState } from "react";
import { CheckCheck } from "lucide-react";
import {
  empApi,
  formatEmpError,
  type AttendanceSummary,
  type StudentView,
} from "../../services/ipc";

export function AttendanceView() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [students, setStudents] = useState<StudentView[]>([]);
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load(targetDate: string) {
    try {
      const [st, existing, sum] = await Promise.all([
        empApi.listStudents(),
        empApi.listAttendanceByDate(targetDate),
        empApi.getAttendanceSummary(targetDate),
      ]);
      setStudents(st);
      setSummary(sum);
      const next: Record<string, string> = {};
      for (const s of st) next[s.id] = "present";
      for (const r of existing) next[r.student_id] = r.status;
      setStatuses(next);
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  useEffect(() => {
    void load(date);
  }, [date]);

  async function handleSave() {
    setError(null);
    setMessage(null);
    try {
      const count = await empApi.markAttendanceBatch({
        attendance_date: date,
        session_code: "daily",
        class_id: null,
        marks: students.map((s) => ({
          student_id: s.id,
          status: statuses[s.id] ?? "present",
          absence_reason: null,
        })),
      });
      setMessage(`Saved daily attendance for ${count} student(s).`);
      setSummary(await empApi.getAttendanceSummary(date));
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Student Attendance Register (FR-020, FR-021)
          </h1>
          <p className="text-sm text-slate-600">
            Fast daily roll-call with instant summary totals.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          />
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={students.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-medium"
          >
            <CheckCheck className="w-4 h-4" /> Save Register
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {message}
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm">
          <div className="bg-white rounded-lg border border-slate-200 p-3">
            <div className="text-xs text-slate-500">Marked</div>
            <div className="text-lg font-semibold">{summary.total}</div>
          </div>
          <div className="bg-white rounded-lg border border-slate-200 p-3">
            <div className="text-xs text-slate-500">Present</div>
            <div className="text-lg font-semibold text-emerald-700">
              {summary.present}
            </div>
          </div>
          <div className="bg-white rounded-lg border border-slate-200 p-3">
            <div className="text-xs text-slate-500">Absent</div>
            <div className="text-lg font-semibold text-rose-700">
              {summary.absent}
            </div>
          </div>
          <div className="bg-white rounded-lg border border-slate-200 p-3">
            <div className="text-xs text-slate-500">Late</div>
            <div className="text-lg font-semibold text-amber-700">
              {summary.late}
            </div>
          </div>
          <div className="bg-white rounded-lg border border-slate-200 p-3">
            <div className="text-xs text-slate-500">Excused</div>
            <div className="text-lg font-semibold">{summary.excused}</div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Adm No</th>
              <th className="px-4 py-2.5">Student</th>
              <th className="px-4 py-2.5">Edition</th>
              <th className="px-4 py-2.5 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {students.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-2.5 font-mono text-xs">{s.admission_no}</td>
                <td className="px-4 py-2.5 font-medium">
                  {s.first_name} {s.last_name}
                </td>
                <td className="px-4 py-2.5 text-xs">{s.edition}</td>
                <td className="px-4 py-2.5 text-right">
                  <select
                    value={statuses[s.id] ?? "present"}
                    onChange={(e) =>
                      setStatuses({ ...statuses, [s.id]: e.target.value })
                    }
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs bg-white"
                  >
                    <option value="present">Present</option>
                    <option value="absent">Absent</option>
                    <option value="late">Late</option>
                    <option value="excused">Excused</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
