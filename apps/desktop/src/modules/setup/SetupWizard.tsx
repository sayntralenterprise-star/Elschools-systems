import { useState, type FormEvent } from "react";
import { Building2, ShieldCheck } from "lucide-react";
import {
  empApi,
  formatEmpError,
  type AuthSession,
  type BootstrapStatus,
  type InstitutionView,
  type SetupWizardInput,
} from "../../services/ipc";

interface SetupWizardProps {
  status: BootstrapStatus;
  onComplete: (institution: InstitutionView, session: AuthSession) => void;
}

const EDITION_LABELS: Record<InstitutionView["edition_scope"], string> = {
  early_childhood: "Early Childhood Edition (Kindergarten / Nursery)",
  primary: "Primary Edition (Primary School)",
  secondary: "Secondary Edition (O-Level & A-Level)",
  higher_ed: "Higher Education Edition (University / College)",
  institution_suite: "Institution Suite (All Levels)",
};

export function SetupWizard({ status, onComplete }: SetupWizardProps) {
  const lockedEdition = status.bundled_edition;
  const [form, setForm] = useState<SetupWizardInput>({
    institution_name: "",
    registration_number: "",
    country_code: "UG",
    edition_scope: lockedEdition ?? "institution_suite",
    currency_code: "UGX",
    timezone: "Africa/Kampala",
    phone: "",
    email: "",
    physical_address: "",
    academic_year_name: "2026",
    academic_year_start: "2026-02-02",
    academic_year_end: "2026-12-04",
    term_name: "Term 1",
    term_start: "2026-02-02",
    term_end: "2026-05-01",
    admin_full_name: "",
    admin_username: "director",
    admin_password: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const [inst, session] = await empApi.completeSetup({
        ...form,
        registration_number: form.registration_number?.trim() || null,
        phone: form.phone?.trim() || null,
        email: form.email?.trim() || null,
        physical_address: form.physical_address?.trim() || null,
      });
      onComplete(inst, session);
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F8FB] py-8 px-4 flex items-center justify-center">
      <div className="w-full max-w-3xl bg-white rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] border border-slate-200/90 overflow-hidden">
        <div className="bg-white border-b border-slate-200 border-t-2 border-t-[#0077BB] px-6 py-5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#0077BB] text-xs font-semibold uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" />
              <span>Local-First Institution Setup (FR-001)</span>
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 mt-1">
              Education Management Platform
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Works 100% offline. Your records stay on this institution computer.
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-[#0077BB]/10 text-[#0077BB] flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800"
            >
              {error}
            </div>
          )}

          <section className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              1. Institution Profile
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Institution Name *
                </span>
                <input
                  type="text"
                  required
                  value={form.institution_name}
                  onChange={(e) =>
                    setForm({ ...form, institution_name: e.target.value })
                  }
                  placeholder="e.g. Greenhill Schools Kampala"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Registration / EMIS Number
                </span>
                <input
                  type="text"
                  value={form.registration_number ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, registration_number: e.target.value })
                  }
                  placeholder="Optional"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Education Edition Scope *
                </span>
                {lockedEdition ? (
                  <div className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800">
                    {EDITION_LABELS[lockedEdition]} (Locked to this installer)
                  </div>
                ) : (
                  <select
                    value={form.edition_scope}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        edition_scope: e.target
                          .value as SetupWizardInput["edition_scope"],
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="institution_suite">
                      Institution Suite (Multi-Level)
                    </option>
                    <option value="early_childhood">
                      Early Childhood (Kindergarten / Nursery)
                    </option>
                    <option value="primary">Primary School</option>
                    <option value="secondary">
                      Secondary School (O-Level & A-Level)
                    </option>
                    <option value="higher_ed">
                      Higher Education (University / College)
                    </option>
                  </select>
                )}
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">
                    Country
                  </span>
                  <input
                    type="text"
                    required
                    value={form.country_code}
                    onChange={(e) =>
                      setForm({ ...form, country_code: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">
                    Currency
                  </span>
                  <input
                    type="text"
                    required
                    value={form.currency_code}
                    onChange={(e) =>
                      setForm({ ...form, currency_code: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>
            </div>
          </section>

          <section className="space-y-4 pt-2 border-t border-slate-200">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              2. Initial Academic Calendar (FR-002)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Academic Year *
                </span>
                <input
                  type="text"
                  required
                  value={form.academic_year_name}
                  onChange={(e) =>
                    setForm({ ...form, academic_year_name: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Year Start
                </span>
                <input
                  type="date"
                  required
                  value={form.academic_year_start}
                  onChange={(e) =>
                    setForm({ ...form, academic_year_start: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Year End
                </span>
                <input
                  type="date"
                  required
                  value={form.academic_year_end}
                  onChange={(e) =>
                    setForm({ ...form, academic_year_end: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Initial Term / Semester *
                </span>
                <input
                  type="text"
                  required
                  value={form.term_name}
                  onChange={(e) =>
                    setForm({ ...form, term_name: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Term Start
                </span>
                <input
                  type="date"
                  required
                  value={form.term_start}
                  onChange={(e) =>
                    setForm({ ...form, term_start: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Term End
                </span>
                <input
                  type="date"
                  required
                  value={form.term_end}
                  onChange={(e) =>
                    setForm({ ...form, term_end: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
          </section>

          <section className="space-y-4 pt-2 border-t border-slate-200">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              3. Owner / Primary Administrator Account (FR-003)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Full Name *
                </span>
                <input
                  type="text"
                  required
                  value={form.admin_full_name}
                  onChange={(e) =>
                    setForm({ ...form, admin_full_name: e.target.value })
                  }
                  placeholder="e.g. Sarah Namukasa"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Username *
                </span>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={form.admin_username}
                  onChange={(e) =>
                    setForm({ ...form, admin_username: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Password (min 8 chars) *
                </span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.admin_password}
                  onChange={(e) =>
                    setForm({ ...form, admin_password: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
          </section>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-[#0077BB] hover:bg-[#005F96] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              {submitting
                ? "Initializing Local Database..."
                : "Complete Institution Setup"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
