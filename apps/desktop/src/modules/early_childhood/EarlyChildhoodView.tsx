import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Baby, ShieldCheck } from "lucide-react";
import {
  empApi,
  formatEmpError,
  type BootstrapStatus,
  type EcAllergyView,
  type EcCareLogView,
  type EcDomainView,
  type EcMilestoneView,
  type EcPickupLogView,
  type GuardianView,
  type StudentView,
} from "../../services/ipc";

interface EarlyChildhoodViewProps {
  status: BootstrapStatus;
}

export function EarlyChildhoodView({ status }: EarlyChildhoodViewProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [students, setStudents] = useState<StudentView[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [guardians, setGuardians] = useState<GuardianView[]>([]);
  const [selectedGuardianId, setSelectedGuardianId] = useState("");
  const [domains, setDomains] = useState<EcDomainView[]>([]);
  const [pickups, setPickups] = useState<EcPickupLogView[]>([]);
  const [milestones, setMilestones] = useState<EcMilestoneView[]>([]);
  const [careLogs, setCareLogs] = useState<EcCareLogView[]>([]);
  const [allergies, setAllergies] = useState<EcAllergyView[]>([]);

  const [domainId, setDomainId] = useState("");
  const [milestoneText, setMilestoneText] = useState("");
  const [rating, setRating] = useState("achieved");
  const [mealsNote, setMealsNote] = useState("");
  const [napMinutes, setNapMinutes] = useState(45);
  const [mood, setMood] = useState("Happy");
  const [allergyTitle, setAllergyTitle] = useState("");

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    try {
      const [st, dom, p, m, c, al] = await Promise.all([
        empApi.listStudents("early_childhood"),
        empApi.listEcDomains(),
        empApi.listEcPickups(today),
        empApi.listEcMilestones(),
        empApi.listEcCareLogs(),
        empApi.listEcAllergies(),
      ]);
      setStudents(st);
      setDomains(dom);
      setPickups(p);
      setMilestones(m);
      setCareLogs(c);
      setAllergies(al);
      if (!selectedStudentId && st[0]) setSelectedStudentId(st[0].id);
      if (!domainId && dom[0]) setDomainId(dom[0].id);
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedStudentId) return;
    void empApi
      .listGuardians(selectedStudentId)
      .then((g) => {
        setGuardians(g);
        setSelectedGuardianId(g[0]?.id ?? "");
      })
      .catch(() => {});
  }, [selectedStudentId]);

  async function handleCheckout(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await empApi.recordEcPickup({
        student_id: selectedStudentId,
        log_date: today,
        action: "check_out",
        guardian_id: selectedGuardianId || null,
        pickup_person_name: null,
        pickup_person_id_ref: null,
        verification_method: "authorised_list",
        notes: "Verified at gate",
      });
      setMessage("Authorised child check-out recorded.");
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleMilestone(e: FormEvent) {
    e.preventDefault();
    if (!status.active_term) return;
    setError(null);
    try {
      await empApi.recordEcMilestone({
        student_id: selectedStudentId,
        term_id: status.active_term.id,
        domain_id: domainId,
        milestone_text: milestoneText,
        rating,
        caregiver_note: null,
        observed_at: today,
      });
      setMilestoneText("");
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleCareLog(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await empApi.recordEcCareLog({
        student_id: selectedStudentId,
        log_date: today,
        meals_note: mealsNote,
        nap_minutes: napMinutes,
        toileting_note: null,
        mood,
        incident_note: null,
      });
      setMealsNote("");
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  async function handleAddAllergy(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await empApi.addEcAllergy({
        student_id: selectedStudentId,
        category: "allergy",
        title: allergyTitle,
        severity: "severe",
        action_plan: "Avoid trigger and notify guardian",
      });
      setAllergyTitle("");
      await refresh();
    } catch (err) {
      setError(formatEmpError(err));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
            <Baby className="w-5 h-5 text-teal-600" />
            <span>Early Childhood Care & Pickup (FR-022, FR-040..043)</span>
          </h1>
          <p className="text-sm text-slate-600">
            Authorised pickup verification, developmental milestones, daily care
            logs, and allergy alerts.
          </p>
        </div>

        <select
          value={selectedStudentId}
          onChange={(e) => setSelectedStudentId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm w-full sm:w-auto sm:min-w-[220px]"
        >
          {students.length === 0 && (
            <option value="">No Early Childhood pupils yet</option>
          )}
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.first_name} {s.last_name} ({s.admission_no})
            </option>
          ))}
        </select>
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleCheckout}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
        >
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-600" />
            <span>Authorised Pickup Check-Out (FR-022)</span>
          </h2>
          <select
            value={selectedGuardianId}
            onChange={(e) => setSelectedGuardianId(e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {guardians.length === 0 && (
              <option value="">No linked guardians</option>
            )}
            {guardians.map((g) => (
              <option key={g.id} value={g.id}>
                {g.full_name} ({g.relationship}) —{" "}
                {g.is_pickup_authorised ? "Authorised" : "NOT Authorised"}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!selectedStudentId}
            className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-medium"
          >
            Verify & Record Pickup
          </button>
          <div className="pt-2 border-t border-slate-100 text-xs space-y-1">
            {pickups.slice(0, 5).map((p) => (
              <div key={p.id} className="text-slate-600">
                <strong>{p.student_name}</strong> · Picked up by{" "}
                {p.pickup_person_name ?? "—"} ({p.verification_method})
              </div>
            ))}
          </div>
        </form>

        <form
          onSubmit={handleAddAllergy}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
        >
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            <span>Health & Allergy Alerts (FR-041)</span>
          </h2>
          <div className="flex gap-2">
            <input
              type="text"
              required
              placeholder="e.g. Groundnuts / Asthma"
              value={allergyTitle}
              onChange={(e) => setAllergyTitle(e.target.value)}
              className="flex-1 rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!selectedStudentId}
              className="px-4 py-2 rounded-lg bg-rose-700 text-white text-sm font-medium"
            >
              Add Alert
            </button>
          </div>
          <div className="space-y-1.5 pt-2">
            {allergies.map((a) => (
              <div
                key={a.id}
                className="p-2 rounded bg-rose-50 border border-rose-200 text-xs text-rose-900"
              >
                <strong>{a.student_name}:</strong> {a.title} ({a.severity})
              </div>
            ))}
          </div>
        </form>

        <form
          onSubmit={handleMilestone}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
        >
          <h2 className="text-sm font-semibold text-slate-900">
            Developmental Milestones (FR-040)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={domainId}
              onChange={(e) => setDomainId(e.target.value)}
              className="rounded border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
            >
              {domains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              value={rating}
              onChange={(e) => setRating(e.target.value)}
              className="rounded border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
            >
              <option value="emerging">Emerging</option>
              <option value="developing">Developing</option>
              <option value="achieved">Achieved</option>
              <option value="exceeding">Exceeding</option>
            </select>
          </div>
          <input
            type="text"
            required
            placeholder="Observation note..."
            value={milestoneText}
            onChange={(e) => setMilestoneText(e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={!selectedStudentId}
            className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm font-medium"
          >
            Save Milestone
          </button>
          <div className="space-y-1 text-xs text-slate-600 pt-2">
            {milestones.slice(0, 4).map((m) => (
              <div key={m.id}>
                <strong>{m.student_name}</strong> [{m.domain_name}]:{" "}
                {m.milestone_text} (<em>{m.rating}</em>)
              </div>
            ))}
          </div>
        </form>

        <form
          onSubmit={handleCareLog}
          className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
        >
          <h2 className="text-sm font-semibold text-slate-900">
            Daily Care Log (FR-041)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              placeholder="Meals note"
              value={mealsNote}
              onChange={(e) => setMealsNote(e.target.value)}
              className="sm:col-span-2 rounded border border-slate-300 px-2.5 py-1.5 text-sm"
            />
            <input
              type="number"
              min={0}
              value={napMinutes}
              onChange={(e) => setNapMinutes(Number(e.target.value))}
              placeholder="Nap mins"
              className="rounded border border-slate-300 px-2.5 py-1.5 text-sm"
            />
          </div>
          <input
            type="text"
            placeholder="Mood (e.g. Happy)"
            value={mood}
            onChange={(e) => setMood(e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
          />
          <button
            type="submit"
            disabled={!selectedStudentId}
            className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm font-medium"
          >
            Record Daily Care
          </button>
          <div className="space-y-1 text-xs text-slate-600 pt-2">
            {careLogs.slice(0, 4).map((c) => (
              <div key={c.id}>
                <strong>{c.student_name}</strong> ({c.log_date}): Mood {c.mood} ·
                Nap {c.nap_minutes ?? 0} mins
              </div>
            ))}
          </div>
        </form>
      </div>
    </div>
  );
}
