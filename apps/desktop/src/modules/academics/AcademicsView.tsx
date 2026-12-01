import { useEffect, useState, type FormEvent } from "react";
import { BookOpen, Lock, Printer } from "lucide-react";
import {
  empApi,
  formatEmpError,
  formatFixedX100,
  hasPermission,
  type AcademicsCatalogue,
  type AssessmentResultView,
  type AssessmentView,
  type AuthSession,
  type BootstrapStatus,
  type GradingRulePackView,
  type ReportCardView,
  type StudentView,
  type SubjectCombinationView,
} from "../../services/ipc";

interface AcademicsViewProps {
  status: BootstrapStatus;
  session: AuthSession;
}

export function AcademicsView({ status, session }: AcademicsViewProps) {
  const institutionScope =
    status.institution?.edition_scope ?? "institution_suite";
  const schoolEdition =
    institutionScope === "primary"
      ? "primary"
      : institutionScope === "secondary"
        ? "secondary"
        : null;
  const scopeLabel =
    institutionScope === "primary"
      ? "Primary"
      : institutionScope === "secondary"
        ? "Secondary"
        : "Primary & Secondary";
  const [tab, setTab] = useState<"marks" | "report_cards" | "structure" | "rules">(
    "marks",
  );
  const [catalogue, setCatalogue] = useState<AcademicsCatalogue>({
    classes: [],
    subjects: [],
  });
  const [assessments, setAssessments] = useState<AssessmentView[]>([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState("");
  const [students, setStudents] = useState<StudentView[]>([]);
  const [results, setResults] = useState<AssessmentResultView[]>([]);
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [reportCards, setReportCards] = useState<ReportCardView[]>([]);
  const [rulePacks, setRulePacks] = useState<GradingRulePackView[]>([]);
  const [combinations, setCombinations] = useState<SubjectCombinationView[]>([]);

  const [classCode, setClassCode] = useState("");
  const [className, setClassName] = useState("");
  const [classEdition, setClassEdition] = useState(
    schoolEdition ?? "primary",
  );
  const [subjCode, setSubjCode] = useState("");
  const [subjName, setSubjName] = useState("");
  const [assessName, setAssessName] = useState("");
  const [assessEdition, setAssessEdition] = useState(
    schoolEdition ?? "primary",
  );
  const [rcStudentId, setRcStudentId] = useState("");
  const [amendResultId, setAmendResultId] = useState<string | null>(null);
  const [amendScore, setAmendScore] = useState("");
  const [amendReason, setAmendReason] = useState("");

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canLock = hasPermission(session, "academics.marks.lock");

  async function refresh() {
    try {
      const [cat, asms, st, rcs, packs, combs] = await Promise.all([
        empApi.listAcademicsCatalogue(),
        empApi.listAssessments(),
        empApi.listStudents(),
        empApi.listReportCards(),
        empApi.listRulePacks(),
        empApi.listCombinations(),
      ]);
      const inScopeStudents =
        schoolEdition
          ? st.filter((student) => student.edition === schoolEdition)
          : st.filter(
              (student) =>
                student.edition === "primary" ||
                student.edition === "secondary",
            );
      const inScopeAssessments = schoolEdition
        ? asms.filter((assessment) => assessment.edition === schoolEdition)
        : asms.filter(
            (assessment) =>
              assessment.edition === "primary" ||
              assessment.edition === "secondary",
          );
      setCatalogue({
        classes: schoolEdition
          ? cat.classes.filter((item) => item.edition === schoolEdition)
          : cat.classes.filter(
              (item) =>
                item.edition === "primary" || item.edition === "secondary",
            ),
        subjects: schoolEdition
          ? cat.subjects.filter((item) => item.edition === schoolEdition)
          : cat.subjects.filter(
              (item) =>
                item.edition === "primary" || item.edition === "secondary",
            ),
      });
      setAssessments(inScopeAssessments);
      setStudents(inScopeStudents);
      setReportCards(
        schoolEdition
          ? rcs.filter((card) => card.edition === schoolEdition)
          : rcs.filter(
              (card) =>
                card.edition === "primary" || card.edition === "secondary",
            ),
      );
      setRulePacks(packs);
      setCombinations(combs);
      if (!selectedAssessmentId && inScopeAssessments[0]) {
        setSelectedAssessmentId(inScopeAssessments[0].id);
      }
      if (!rcStudentId && inScopeStudents[0]) {
        setRcStudentId(inScopeStudents[0].id);
      }
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedAssessmentId) return;
    void empApi
      .listAssessmentResults(selectedAssessmentId)
      .then((rows) => {
        setResults(rows);
        const map: Record<string, string> = {};
        for (const r of rows) {
          map[r.student_id] =
            r.raw_score_x100 !== null ? (r.raw_score_x100 / 100).toString() : "";
        }
        setDraftScores(map);
      })
      .catch(() => {});
  }, [selectedAssessmentId]);

  async function handleCreateAssessment(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await empApi.createAssessment({
        edition: assessEdition,
        class_id: catalogue.classes[0]?.id ?? null,
        subject_id: catalogue.subjects[0]?.id ?? null,
        name: assessName,
        assessment_type: "end_of_term",
        max_score_x100: 10000,
        weight_percent_x100: 10000,
      });
      setAssessName("");
      setSelectedAssessmentId(created.id);
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleSaveMarks() {
    if (!selectedAssessmentId) return;
    setError(null);
    setMessage(null);
    try {
      const entries = students.map((s) => {
        const raw = draftScores[s.id]?.trim();
        const score = raw ? Math.round(Number(raw) * 100) : null;
        return {
          student_id: s.id,
          raw_score_x100: score,
          is_absent: false,
          teacher_remark: null,
        };
      });
      const updated = await empApi.saveAssessmentResults(
        selectedAssessmentId,
        entries,
      );
      setResults(updated);
      setMessage("Saved draft marks.");
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleLock() {
    if (!selectedAssessmentId) return;
    setError(null);
    try {
      await empApi.lockAssessment(selectedAssessmentId, "locked");
      setMessage("Assessment results locked and audited.");
      setResults(await empApi.listAssessmentResults(selectedAssessmentId));
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleAmend(e: FormEvent) {
    e.preventDefault();
    if (!amendResultId) return;
    setError(null);
    try {
      await empApi.amendLockedResult(
        amendResultId,
        Math.round(Number(amendScore) * 100),
        amendReason,
      );
      setAmendResultId(null);
      setAmendReason("");
      setMessage("Locked mark amended with audited reason.");
      if (selectedAssessmentId) {
        setResults(await empApi.listAssessmentResults(selectedAssessmentId));
      }
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-teal-600" />
            <span>{scopeLabel} Academics (FR-030..063)</span>
          </h1>
          <p className="text-sm text-slate-600">
            Classes, subjects, marks grid with moderation lock, Uganda draft
            rule packs, and printable report cards.
          </p>
        </div>

        <div className="flex gap-1.5 bg-white p-1 rounded-lg border border-slate-200 text-xs font-medium">
          {(["marks", "report_cards", "structure", "rules"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-md ${
                tab === t
                  ? "bg-teal-700 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {t === "marks"
                ? "Marks & Locking"
                : t === "report_cards"
                  ? "Report Cards"
                  : t === "structure"
                    ? "Classes & Subjects"
                    : "Uganda Draft Rules"}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800 print:hidden">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 print:hidden">
          {message}
        </div>
      )}

      {tab === "marks" && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateAssessment}
            className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-2.5"
          >
            <input
              type="text"
              required
              placeholder="Assessment title (e.g. Term 1 Mid-Term)"
              value={assessName}
              onChange={(e) => setAssessName(e.target.value)}
              className="flex-1 rounded border border-slate-300 px-3 py-1.5 text-sm"
            />
            <select
              value={assessEdition}
              onChange={(e) => setAssessEdition(e.target.value)}
              className="rounded border border-slate-300 px-3 py-1.5 text-sm bg-white"
            >
              {schoolEdition ? (
                <option value={schoolEdition}>{scopeLabel}</option>
              ) : (
                <>
                  <option value="primary">Primary</option>
                  <option value="secondary">Secondary</option>
                </>
              )}
            </select>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-teal-700 text-white text-sm font-medium"
            >
              Create Assessment
            </button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                value={selectedAssessmentId}
                onChange={(e) => setSelectedAssessmentId(e.target.value)}
                className="rounded border border-slate-300 px-3 py-1.5 text-sm bg-white w-full sm:w-auto sm:min-w-[220px]"
              >
                {assessments.length === 0 && (
                  <option value="">Create an assessment first</option>
                )}
                {assessments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.edition})
                  </option>
                ))}
              </select>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!selectedAssessmentId || students.length === 0}
                  onClick={() => void handleSaveMarks()}
                  className="px-4 py-1.5 rounded bg-teal-700 text-white text-sm font-medium disabled:opacity-50"
                >
                  Save Marks
                </button>
                {canLock && (
                  <button
                    type="button"
                    disabled={!selectedAssessmentId}
                    onClick={() => void handleLock()}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded bg-slate-800 text-white text-sm font-medium disabled:opacity-50"
                  >
                    <Lock className="w-3.5 h-3.5" /> Lock Marks
                  </button>
                )}
              </div>
            </div>

            {amendResultId && (
              <form
                onSubmit={handleAmend}
                className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex flex-wrap items-center gap-2 text-xs"
              >
                <span className="font-semibold text-amber-900">
                  Amend Locked Score:
                </span>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="New score (0-100)"
                  value={amendScore}
                  onChange={(e) => setAmendScore(e.target.value)}
                  className="rounded border border-amber-300 bg-white px-2 py-1 w-32"
                />
                <input
                  type="text"
                  required
                  placeholder="Mandatory audit reason"
                  value={amendReason}
                  onChange={(e) => setAmendReason(e.target.value)}
                  className="flex-1 rounded border border-amber-300 bg-white px-2 py-1"
                />
                <button
                  type="submit"
                  className="px-3 py-1 rounded bg-amber-700 text-white font-medium"
                >
                  Commit Amendment
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2">Student</th>
                    <th className="px-4 py-2">Score (/100)</th>
                    <th className="px-4 py-2">Lock Status</th>
                    <th className="px-4 py-2 text-right">Audit Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {students.map((s) => {
                    const res = results.find((r) => r.student_id === s.id);
                    const locked = res?.lock_status === "locked";
                    return (
                      <tr key={s.id}>
                        <td className="px-4 py-2 font-medium">
                          {s.first_name} {s.last_name}
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.01"
                            disabled={locked}
                            value={draftScores[s.id] ?? ""}
                            onChange={(e) =>
                              setDraftScores({
                                ...draftScores,
                                [s.id]: e.target.value,
                              })
                            }
                            className="w-28 rounded border border-slate-300 px-2 py-1 text-sm disabled:bg-slate-100"
                          />
                        </td>
                        <td className="px-4 py-2 text-xs">
                          {res ? res.lock_status : "unentered"}
                        </td>
                        <td className="px-4 py-2 text-right">
                          {locked && canLock && res && (
                            <button
                              type="button"
                              onClick={() => {
                                setAmendResultId(res.id);
                                setAmendScore(
                                  res.raw_score_x100 !== null
                                    ? formatFixedX100(res.raw_score_x100)
                                    : "",
                                );
                              }}
                              className="text-xs text-amber-700 hover:underline font-medium"
                            >
                              Amend Locked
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
        </div>
      )}

      {tab === "report_cards" && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center gap-3 print:hidden">
            <select
              value={rcStudentId}
              onChange={(e) => setRcStudentId(e.target.value)}
              className="rounded border border-slate-300 px-3 py-1.5 text-sm bg-white w-full sm:w-auto sm:min-w-[200px]"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.first_name} {s.last_name} ({s.admission_no})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!rcStudentId}
              onClick={async () => {
                await empApi.generateReportCard(
                  rcStudentId,
                  "Steady effort this term",
                  "Approved for promotion track",
                );
                await refresh();
              }}
              className="px-4 py-1.5 rounded bg-teal-700 text-white text-sm font-medium"
            >
              Generate Report Card
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded border border-slate-300 text-sm font-medium"
            >
              <Printer className="w-4 h-4" /> Print View
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reportCards.map((rc) => (
              <div
                key={rc.id}
                className="bg-white rounded-xl border border-slate-200 p-5 space-y-2"
              >
                <div className="flex justify-between items-center">
                  <h3 className="font-semibold text-slate-900">
                    {rc.student_name}
                  </h3>
                  <span className="text-xs uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                    {rc.edition} · {rc.status}
                  </span>
                </div>
                <pre className="text-xs bg-slate-50 p-3 rounded border border-slate-200 overflow-x-auto">
                  {JSON.stringify(JSON.parse(rc.summary_json), null, 2)}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "structure" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await empApi.createClass({
                edition: classEdition,
                code: classCode,
                name: className,
                level_order: catalogue.classes.length + 1,
              });
              setClassCode("");
              setClassName("");
              await refresh();
            }}
            className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold">Classes (P.1–P.7, S.1–S.6)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                required
                placeholder="Code (P7)"
                value={classCode}
                onChange={(e) => setClassCode(e.target.value)}
                className="rounded border border-slate-300 px-2.5 py-1.5 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Name (Primary 7)"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="rounded border border-slate-300 px-2.5 py-1.5 text-sm"
              />
              <select
                value={classEdition}
                onChange={(e) => setClassEdition(e.target.value)}
                className="rounded border border-slate-300 px-2 py-1.5 text-sm bg-white"
              >
                {schoolEdition ? (
                  <option value={schoolEdition}>{scopeLabel}</option>
                ) : (
                  <>
                    <option value="early_childhood">Early Childhood</option>
                    <option value="primary">Primary</option>
                    <option value="secondary">Secondary</option>
                  </>
                )}
              </select>
            </div>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-teal-700 text-white text-sm font-medium"
            >
              Add Class
            </button>
            <ul className="text-xs text-slate-700 space-y-1 pt-2">
              {catalogue.classes.map((c) => (
                <li key={c.id}>
                  <strong>{c.code}</strong> — {c.name} ({c.edition})
                </li>
              ))}
            </ul>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await empApi.createSubject({
                edition: classEdition,
                code: subjCode,
                name: subjName,
                is_compulsory: true,
                subject_group: "core",
              });
              setSubjCode("");
              setSubjName("");
              await refresh();
            }}
            className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold">
              Subjects & A-Level Combinations ({combinations.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Code (MTH)"
                value={subjCode}
                onChange={(e) => setSubjCode(e.target.value)}
                className="rounded border border-slate-300 px-2.5 py-1.5 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Mathematics"
                value={subjName}
                onChange={(e) => setSubjName(e.target.value)}
                className="rounded border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-slate-800 text-white text-sm font-medium"
            >
              Add Subject
            </button>
            <ul className="text-xs text-slate-700 space-y-1 pt-2">
              {catalogue.subjects.map((s) => (
                <li key={s.id}>
                  <strong>{s.code}</strong> — {s.name} ({s.edition})
                </li>
              ))}
            </ul>
          </form>
        </div>
      )}

      {tab === "rules" && (
        <div className="space-y-3">
          {rulePacks.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-xl border border-slate-200 p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {p.name}
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">
                    {p.code} · {p.edition}
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-medium">
                  {p.rule_status}
                </span>
              </div>
              <pre className="text-[11px] bg-slate-50 p-2.5 rounded border border-slate-200 overflow-x-auto">
                {JSON.stringify(JSON.parse(p.rules_json), null, 2)}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
