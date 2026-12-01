import { useEffect, useState, type FormEvent } from "react";
import { GraduationCap } from "lucide-react";
import {
  empApi,
  formatEmpError,
  formatFixedX100,
  type AcademicStandingView,
  type GraduationClearanceView,
  type HigherEdCatalogue,
  type StudentView,
} from "../../services/ipc";

export function HigherEdView() {
  const [catalogue, setCatalogue] = useState<HigherEdCatalogue>({
    faculties: [],
    departments: [],
    programmes: [],
    courses: [],
  });
  const [students, setStudents] = useState<StudentView[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedProgrammeId, setSelectedProgrammeId] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");

  const [facCode, setFacCode] = useState("");
  const [facName, setFacName] = useState("");
  const [deptCode, setDeptCode] = useState("");
  const [deptName, setDeptName] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [courseTitle, setCourseTitle] = useState("");

  const [lastRegId, setLastRegId] = useState<string | null>(null);
  const [gradeScore, setGradeScore] = useState("82");
  const [standing, setStanding] = useState<AcademicStandingView | null>(null);
  const [clearance, setClearance] = useState<GraduationClearanceView | null>(
    null,
  );
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const [cat, st] = await Promise.all([
        empApi.listHigherEdCatalogue(),
        empApi.listStudents("higher_ed"),
      ]);
      setCatalogue(cat);
      setStudents(st);
      if (!selectedStudentId && st[0]) setSelectedStudentId(st[0].id);
      if (!selectedProgrammeId && cat.programmes[0])
        setSelectedProgrammeId(cat.programmes[0].id);
      if (!selectedCourseId && cat.courses[0])
        setSelectedCourseId(cat.courses[0].id);
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAddFaculty(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await empApi.createFaculty(facCode, facName);
      setFacCode("");
      setFacName("");
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleAddDept(e: FormEvent) {
    e.preventDefault();
    const fac = catalogue.faculties[0];
    if (!fac) return;
    setError(null);
    try {
      await empApi.createDepartment(fac.id, deptCode, deptName);
      setDeptCode("");
      setDeptName("");
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleAddCourse(e: FormEvent) {
    e.preventDefault();
    const dept = catalogue.departments[0];
    if (!dept) return;
    setError(null);
    try {
      await empApi.createCourse({
        department_id: dept.id,
        code: courseCode,
        title: courseTitle,
        credit_units_x100: 300,
        is_core: true,
      });
      setCourseCode("");
      setCourseTitle("");
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleRegister() {
    if (!selectedStudentId || !selectedCourseId) return;
    setError(null);
    setMessage(null);
    try {
      const reg = await empApi.registerCourse(
        selectedStudentId,
        selectedCourseId,
        selectedProgrammeId || null,
      );
      setLastRegId(reg.id);
      setMessage(`Registered ${reg.course_code} (${reg.course_title}).`);
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-teal-600" />
          <span>Higher Education Engine (FR-070..073)</span>
        </h1>
        <p className="text-sm text-slate-600">
          Faculties, departments, programmes, prerequisite & credit-load course
          registration, GPA/CGPA, and graduation clearance.
        </p>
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form
          onSubmit={handleAddFaculty}
          className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5"
        >
          <h2 className="text-xs font-semibold uppercase text-slate-500">
            1. Faculties ({catalogue.faculties.length})
          </h2>
          <input
            type="text"
            required
            placeholder="Code (FCI)"
            value={facCode}
            onChange={(e) => setFacCode(e.target.value)}
            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Faculty name"
            value={facName}
            onChange={(e) => setFacName(e.target.value)}
            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded bg-teal-700 text-white text-xs font-medium"
          >
            Add Faculty
          </button>
        </form>

        <form
          onSubmit={handleAddDept}
          className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5"
        >
          <h2 className="text-xs font-semibold uppercase text-slate-500">
            2. Departments ({catalogue.departments.length})
          </h2>
          <input
            type="text"
            required
            placeholder="Code (CS)"
            value={deptCode}
            onChange={(e) => setDeptCode(e.target.value)}
            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Department name"
            value={deptName}
            onChange={(e) => setDeptName(e.target.value)}
            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
          />
          <button
            type="submit"
            disabled={catalogue.faculties.length === 0}
            className="px-3 py-1.5 rounded bg-teal-700 disabled:opacity-50 text-white text-xs font-medium"
          >
            Add Department
          </button>
        </form>

        <form
          onSubmit={handleAddCourse}
          className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5"
        >
          <h2 className="text-xs font-semibold uppercase text-slate-500">
            3. Courses ({catalogue.courses.length})
          </h2>
          <input
            type="text"
            required
            placeholder="Code (CS101)"
            value={courseCode}
            onChange={(e) => setCourseCode(e.target.value)}
            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Course title"
            value={courseTitle}
            onChange={(e) => setCourseTitle(e.target.value)}
            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
          />
          <button
            type="submit"
            disabled={catalogue.departments.length === 0}
            className="px-3 py-1.5 rounded bg-slate-800 disabled:opacity-50 text-white text-xs font-medium"
          >
            Add Course (3 CU)
          </button>
        </form>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">
          Course Registration, GPA & Graduation Clearance
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="rounded border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {students.length === 0 && (
              <option value="">No Higher Ed students</option>
            )}
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.first_name} {s.last_name} ({s.admission_no})
              </option>
            ))}
          </select>
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="rounded border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {catalogue.courses.length === 0 && (
              <option value="">No courses</option>
            )}
            {catalogue.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title} ({formatFixedX100(c.credit_units_x100)} CU)
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!selectedStudentId || !selectedCourseId}
            onClick={() => void handleRegister()}
            className="px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium disabled:opacity-50"
          >
            Register Course
          </button>
        </div>

        {lastRegId && (
          <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-100">
            <span>Record grade (/100) for latest registration:</span>
            <input
              type="number"
              min={0}
              max={100}
              value={gradeScore}
              onChange={(e) => setGradeScore(e.target.value)}
              className="w-20 rounded border border-slate-300 px-2 py-1"
            />
            <button
              type="button"
              onClick={async () => {
                const res = await empApi.recordCourseGrade(
                  lastRegId,
                  Math.round(Number(gradeScore) * 100),
                );
                setMessage(
                  `Recorded ${res.final_grade} (${res.registration_status}).`,
                );
              }}
              className="px-3 py-1 rounded bg-slate-800 text-white font-medium"
            >
              Save Grade
            </button>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-2">
          <button
            type="button"
            disabled={!selectedStudentId}
            onClick={async () => {
              setStanding(await empApi.computeStanding(selectedStudentId));
            }}
            className="px-4 py-1.5 rounded border border-slate-300 text-xs font-medium"
          >
            Compute GPA / CGPA
          </button>
          {selectedProgrammeId && (
            <button
              type="button"
              disabled={!selectedStudentId}
              onClick={async () => {
                setClearance(
                  await empApi.checkGraduationClearance(
                    selectedStudentId,
                    selectedProgrammeId,
                  ),
                );
              }}
              className="px-4 py-1.5 rounded border border-slate-300 text-xs font-medium"
            >
              Check Graduation Clearance
            </button>
          )}
        </div>

        {standing && (
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            Semester GPA:{" "}
            <strong>{formatFixedX100(standing.semester_gpa_x100)}</strong> ·
            CGPA: <strong>{formatFixedX100(standing.cgpa_x100)}</strong> ·
            Credits Earned:{" "}
            <strong>{formatFixedX100(standing.credits_earned_x100)}</strong> ·
            Standing: <strong className="uppercase">{standing.standing}</strong>
          </div>
        )}
        {clearance && (
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            Clearance Status:{" "}
            <strong className="uppercase">{clearance.overall_status}</strong> ·
            Academic Cleared: {clearance.academic_cleared ? "Yes" : "No"} ·
            Finance Cleared: {clearance.finance_cleared ? "Yes" : "No"}
          </div>
        )}
      </div>
    </div>
  );
}
