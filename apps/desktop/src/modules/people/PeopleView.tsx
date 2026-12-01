import { useEffect, useState, type FormEvent } from "react";
import { Upload, UserPlus } from "lucide-react";
import {
  empApi,
  formatEmpError,
  type AdmissionView,
  type BootstrapStatus,
  type CsvPreviewResult,
  type GuardianView,
  type StaffView,
  type StudentView,
} from "../../services/ipc";

interface PeopleViewProps {
  status: BootstrapStatus;
}

export function PeopleView({ status }: PeopleViewProps) {
  const institutionScope =
    status.institution?.edition_scope ?? "institution_suite";
  const allowedEdition =
    institutionScope === "institution_suite"
      ? null
      : institutionScope;
  type PeopleEdition =
    | "early_childhood"
    | "primary"
    | "secondary"
    | "higher_ed";
  function formatPeopleEdition(value: PeopleEdition): string {
    if (value === "early_childhood") return "Early Childhood";
    if (value === "higher_ed") return "Higher Education";
    if (value === "primary") return "Primary";
    return "Secondary";
  }

  const [tab, setTab] = useState<"students" | "admissions" | "staff" | "csv">(
    "students",
  );
  const [students, setStudents] = useState<StudentView[]>([]);
  const [admissions, setAdmissions] = useState<AdmissionView[]>([]);
  const [staff, setStaff] = useState<StaffView[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    null,
  );
  const [guardians, setGuardians] = useState<GuardianView[]>([]);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [edition, setEdition] = useState<PeopleEdition>(
    allowedEdition ?? "primary",
  );
  const [gender, setGender] = useState("F");

  const [gName, setGName] = useState("");
  const [gPhone, setGPhone] = useState("");
  const [gRel, setGRel] = useState("Parent");
  const [gPickup, setGPickup] = useState(true);

  const [staffName, setStaffName] = useState("");
  const [staffRole, setStaffRole] = useState("teacher");
  const [csvText, setCsvText] = useState(
    "first_name,last_name,edition,gender,dob\nGrace,Luwemba,primary,F,2016-05-01\n",
  );
  const [csvPreview, setCsvPreview] = useState<CsvPreviewResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const [st, ad, sf] = await Promise.all([
        empApi.listStudents(),
        empApi.listAdmissions(),
        empApi.listStaff(),
      ]);
      setStudents(
        allowedEdition
          ? st.filter((student) => student.edition === allowedEdition)
          : st,
      );
      setAdmissions(
        allowedEdition
          ? ad.filter((admission) => admission.target_edition === allowedEdition)
          : ad,
      );
      setStaff(sf);
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  useEffect(() => {
    void refresh();
    // The institution edition is setup data and determines which people type is in scope.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadGuardians(studentId: string) {
    setSelectedStudentId(studentId);
    try {
      setGuardians(await empApi.listGuardians(studentId));
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleCreateStudent(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await empApi.createStudent({
        admission_no: null,
        first_name: firstName,
        last_name: lastName,
        other_names: null,
        date_of_birth: null,
        gender,
        edition,
        class_id: null,
        admission_date: new Date().toISOString().slice(0, 10),
        medical_notes: null,
        special_needs_notes: null,
      });
      setFirstName("");
      setLastName("");
      setMessage("Student admitted and indexed for global FTS5 search.");
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleAddGuardian(e: FormEvent) {
    e.preventDefault();
    if (!selectedStudentId) return;
    setError(null);
    try {
      await empApi.createAndLinkGuardian({
        student_id: selectedStudentId,
        full_name: gName,
        phone_primary: gPhone,
        email: null,
        relationship: gRel,
        is_primary_contact: true,
        is_pickup_authorised: gPickup,
        is_financially_responsible: true,
      });
      setGName("");
      setGPhone("");
      await loadGuardians(selectedStudentId);
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleCreateAdmission(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await empApi.createAdmission({
        first_name: firstName,
        last_name: lastName,
        date_of_birth: null,
        gender,
        target_edition: edition,
        target_class_or_programme_id: null,
        notes: null,
      });
      setFirstName("");
      setLastName("");
      setMessage("Application recorded.");
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleCreateStaff(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await empApi.createStaff({
        staff_no: null,
        full_name: staffName,
        role_category: staffRole,
        phone: null,
        email: null,
        qualifications: null,
      });
      setStaffName("");
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handlePreviewCsv() {
    setError(null);
    try {
      setCsvPreview(await empApi.previewStudentsCsv(csvText));
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleCommitCsv() {
    setError(null);
    try {
      const created = await empApi.commitStudentsCsv(csvText);
      setMessage(`Imported ${created.length} student(s) cleanly.`);
      setCsvPreview(null);
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            People, Guardians & Admissions (FR-010..015)
          </h1>
          <p className="text-sm text-slate-600">
            Manage students across all 4 editions, linked guardians, staff, and
            CSV bulk imports.
          </p>
        </div>

        <div className="flex gap-1.5 bg-white p-1 rounded-lg border border-slate-200 text-xs font-medium">
          {(["students", "admissions", "staff", "csv"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-md capitalize ${
                tab === t
                  ? "bg-teal-700 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {t === "csv" ? "CSV Import" : t}
            </button>
          ))}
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

      {tab === "students" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <form
              onSubmit={handleCreateStudent}
              className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5"
            >
              <input
                type="text"
                required
                placeholder="First name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="rounded border border-slate-300 px-2.5 py-1.5 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Last name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="rounded border border-slate-300 px-2.5 py-1.5 text-sm"
              />
              <select
                value={edition}
                onChange={(e) =>
                  setEdition(e.target.value as PeopleEdition)
                }
                className="rounded border border-slate-300 px-2 py-1.5 text-sm bg-white"
              >
                {allowedEdition ? (
                  <option value={allowedEdition}>
                    {formatPeopleEdition(
                      allowedEdition as PeopleEdition,
                    )}
                  </option>
                ) : (
                  <>
                    <option value="early_childhood">Early Childhood</option>
                    <option value="primary">Primary</option>
                    <option value="secondary">Secondary</option>
                    <option value="higher_ed">Higher Ed</option>
                  </>
                )}
              </select>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="rounded border border-slate-300 px-2 py-1.5 text-sm bg-white"
              >
                <option value="F">Female</option>
                <option value="M">Male</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 rounded bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium px-3 py-1.5"
              >
                <UserPlus className="w-4 h-4" /> Admit
              </button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Adm No</th>
                    <th className="px-4 py-2.5">Name</th>
                    <th className="px-4 py-2.5">Edition</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Guardians</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5 font-mono text-xs">
                        {s?.admission_no}
                      </td>
                      <td className="px-4 py-2.5 font-medium">
                        {s.first_name} {s.last_name}
                      </td>
                      <td className="px-4 py-2.5 text-xs capitalize">
                        {s.edition.replace("_", " ")}
                      </td>
                      <td className="px-4 py-2.5 text-xs">{s.status}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void loadGuardians(s.id)}
                          className="text-xs text-teal-700 hover:underline font-medium"
                        >
                          Manage Guardians
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Linked Guardians (Many-to-Many)
            </h2>
            {!selectedStudentId ? (
              <p className="text-xs text-slate-500">
                Select a student to view or link authorised guardians.
              </p>
            ) : (
              <>
                <div className="space-y-2">
                  {guardians.map((g) => (
                    <div
                      key={g.id}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div className="font-semibold">
                        {g.full_name} ({g.relationship})
                      </div>
                      <div className="text-slate-600">{g.phone_primary}</div>
                      <div className="text-[11px] text-teal-700 mt-0.5">
                        {g.is_pickup_authorised
                          ? "Authorised for Pickup"
                          : "No Pickup Authority"}
                      </div>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleAddGuardian} className="space-y-2 pt-2 border-t border-slate-200">
                  <input
                    type="text"
                    required
                    placeholder="Guardian full name"
                    value={gName}
                    onChange={(e) => setGName(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Phone (+256...)"
                    value={gPhone}
                    onChange={(e) => setGPhone(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Relationship"
                    value={gRel}
                    onChange={(e) => setGRel(e.target.value)}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={gPickup}
                      onChange={(e) => setGPickup(e.target.checked)}
                    />
                    <span>Authorised for EC Pickup</span>
                  </label>
                  <button
                    type="submit"
                    className="w-full py-1.5 rounded bg-slate-800 text-white text-xs font-medium"
                  >
                    Link Guardian
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {tab === "admissions" && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateAdmission}
            className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-2.5"
          >
            <input
              type="text"
              required
              placeholder="First name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="rounded border border-slate-300 px-3 py-1.5 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Last name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="rounded border border-slate-300 px-3 py-1.5 text-sm"
            />
            <select
              value={edition}
              onChange={(e) =>
                setEdition(e.target.value as PeopleEdition)
              }
              className="rounded border border-slate-300 px-3 py-1.5 text-sm bg-white"
            >
              {allowedEdition ? (
                <option value={allowedEdition}>
                  {formatPeopleEdition(
                    allowedEdition as PeopleEdition,
                  )}
                </option>
              ) : (
                <>
                  <option value="early_childhood">Early Childhood</option>
                  <option value="primary">Primary</option>
                  <option value="secondary">Secondary</option>
                  <option value="higher_ed">Higher Ed</option>
                </>
              )}
            </select>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-teal-700 text-white text-sm font-medium"
            >
              Record Application
            </button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">App No</th>
                  <th className="px-4 py-2.5">Applicant</th>
                  <th className="px-4 py-2.5">Target Edition</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {admissions.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 font-mono text-xs">
                      {a?.application_no}
                    </td>
                    <td className="px-4 py-2.5 font-medium">
                      {a.first_name} {a.last_name}
                    </td>
                    <td className="px-4 py-2.5 text-xs">{a.target_edition}</td>
                    <td className="px-4 py-2.5 text-xs">{a.status}</td>
                    <td className="px-4 py-2.5 text-right">
                      {a.status !== "enrolled" && (
                        <button
                          type="button"
                          onClick={async () => {
                            await empApi.enrolAdmission(a.id);
                            await refresh();
                          }}
                          className="px-3 py-1 rounded bg-emerald-700 text-white text-xs font-medium"
                        >
                          Admit & Enrol
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "staff" && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateStaff}
            className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-2.5"
          >
            <input
              type="text"
              required
              placeholder="Staff full name"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              className="flex-1 rounded border border-slate-300 px-3 py-1.5 text-sm"
            />
            <select
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value)}
              className="rounded border border-slate-300 px-3 py-1.5 text-sm bg-white"
            >
              <option value="teacher">Teacher</option>
              <option value="lecturer">Lecturer</option>
              <option value="caregiver">Caregiver</option>
              <option value="bursar">Bursar</option>
              <option value="admin">Administrator</option>
            </select>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-teal-700 text-white text-sm font-medium"
            >
              Add Staff
            </button>
          </form>
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Staff No</th>
                  <th className="px-4 py-2.5">Name</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {staff.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2.5 font-mono text-xs">{s.staff_no}</td>
                    <td className="px-4 py-2.5 font-medium">{s.full_name}</td>
                    <td className="px-4 py-2.5 text-xs">{s.role_category}</td>
                    <td className="px-4 py-2.5 text-xs">{s.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "csv" && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Upload className="w-4 h-4 text-teal-600" />
            <span>Bulk Student CSV Import (FR-014)</span>
          </h2>
          <textarea
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-lg border border-slate-300 p-3 text-xs font-mono"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handlePreviewCsv()}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium"
            >
              Validate Preview
            </button>
            {csvPreview && csvPreview.error_count === 0 && (
              <button
                type="button"
                onClick={() => void handleCommitCsv()}
                className="px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium"
              >
                Commit {csvPreview.valid_count} Student(s)
              </button>
            )}
          </div>
          {csvPreview && (
            <div className="text-xs text-slate-700">
              Valid: <strong>{csvPreview.valid_count}</strong> · Errors:{" "}
              <strong>{csvPreview.error_count}</strong>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
