import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Baby,
  Brain,
  Calendar,
  CheckCircle2,
  Clock,
  Heart,
  MessageCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import type { NavSection } from "../../layouts/AppShell";
import {
  empApi,
  formatEmpError,
  type AttendanceRecordView,
  type AttendanceSummary,
  type BootstrapStatus,
  type ClassView,
  type EcAllergyView,
  type EcCareLogView,
  type EcDomainView,
  type EcMilestoneView,
  type EcPickupLogView,
  type GuardianView,
  type MessageView,
  type StudentView,
} from "../../services/ipc";
import {
  DomainProgressBar,
  DonutChart,
  HorizontalRankedBarChart,
} from "./charts";
import { ChartCard, DashboardTopBar, KpiCard } from "./components";
import {
  buildEcInsight,
  computeAgeLabel,
  computeEcDomainProgress,
  DASHBOARD_PALETTE,
  type EcDomainProgressItem,
} from "./editionMeta";

interface EarlyChildhoodDashboardProps {
  status: BootstrapStatus;
  onNavigate: (section: NavSection) => void;
}

type ProfileTab = "development" | "attendance" | "notes" | "medical";

const DOMAIN_VISUALS = [
  {
    icon: <Heart className="w-3.5 h-3.5 text-[#0077BB]" />,
    iconBgClass: "bg-[#0077BB]/10",
  },
  {
    icon: <MessageCircle className="w-3.5 h-3.5 text-[#009988]" />,
    iconBgClass: "bg-[#009988]/10",
  },
  {
    icon: <Sparkles className="w-3.5 h-3.5 text-[#EE7733]" />,
    iconBgClass: "bg-[#EE7733]/10",
  },
  {
    icon: <Brain className="w-3.5 h-3.5 text-slate-700" />,
    iconBgClass: "bg-slate-100",
  },
];

const SAMPLE_CLASSES: Array<{ id: string; name: string; count: number }> = [
  { id: "sample-baby", name: "Baby Class", count: 10 },
  { id: "sample-middle", name: "Middle Class", count: 9 },
  { id: "sample-top", name: "Top Class", count: 9 },
];

const SAMPLE_DOMAINS: EcDomainProgressItem[] = [
  { id: "dom-social", name: "Social & Emotional", percent: 92, count: 6 },
  { id: "dom-lang", name: "Language & Literacy", percent: 84, count: 5 },
  { id: "dom-motor", name: "Motor Skills", percent: 88, count: 4 },
  { id: "dom-cog", name: "Cognitive & Numeracy", percent: 76, count: 5 },
];

const SAMPLE_CARE_LOGS = [
  {
    id: "sc-1",
    log_date: "Today",
    student_name: "Aisha Nakato",
    nap_minutes: 55,
    incident_note: "Completed phonics circle & fruit snack",
    mood: "Happy",
  },
  {
    id: "sc-2",
    log_date: "Today",
    student_name: "Ethan Mugisha",
    nap_minutes: 45,
    incident_note: "Building blocks & outdoor play",
    mood: "Engaged",
  },
  {
    id: "sc-3",
    log_date: "Today",
    student_name: "Chloe Namono",
    nap_minutes: 60,
    incident_note: "Lunch finished · resting well",
    mood: "Calm",
  },
];

const SAMPLE_MESSAGES = [
  {
    id: "sm-1",
    subject: "Pickup Authorisation",
    channel: "sms",
    created_at: "Today · 10:24",
    body: "Aunt Grace Kato authorised to collect Aisha Nakato at 3:30 PM.",
  },
  {
    id: "sm-2",
    subject: "Weekly Progress Note",
    channel: "app",
    created_at: "Today · 09:10",
    body: "Middle Class shape recognition cards shared with guardians.",
  },
];

export function EarlyChildhoodDashboard({
  status,
  onNavigate,
}: EarlyChildhoodDashboardProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>("all");
  const [profileTab, setProfileTab] = useState<ProfileTab>("development");
  const [sampleMode, setSampleMode] = useState(false);

  const [students, setStudents] = useState<StudentView[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [guardians, setGuardians] = useState<GuardianView[]>([]);
  const [classes, setClasses] = useState<ClassView[]>([]);
  const [domains, setDomains] = useState<EcDomainView[]>([]);
  const [milestones, setMilestones] = useState<EcMilestoneView[]>([]);
  const [pickups, setPickups] = useState<EcPickupLogView[]>([]);
  const [careLogs, setCareLogs] = useState<EcCareLogView[]>([]);
  const [allergies, setAllergies] = useState<EcAllergyView[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecordView[]>([]);
  const [attendanceSummary, setAttendanceSummary] =
    useState<AttendanceSummary | null>(null);
  const [messages, setMessages] = useState<MessageView[]>([]);
  const [lastUpdated, setLastUpdated] = useState(() => new Date());
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const [st, cat, dom, m, p, c, al, att, attSum, msgs] = await Promise.all([
        empApi.listStudents("early_childhood"),
        empApi.listAcademicsCatalogue().catch(() => ({ classes: [], subjects: [] })),
        empApi.listEcDomains(),
        empApi.listEcMilestones(),
        empApi.listEcPickups(selectedDate),
        empApi.listEcCareLogs(),
        empApi.listEcAllergies(),
        empApi.listAttendanceByDate(selectedDate).catch(() => []),
        empApi.getAttendanceSummary(selectedDate).catch(() => null),
        empApi.listMessages().catch(() => []),
      ]);
      setStudents(st);
      setClasses(cat.classes.filter((cls) => cls.edition === "early_childhood"));
      setDomains(dom);
      setMilestones(m);
      setPickups(p);
      setCareLogs(c);
      setAllergies(al);
      setAttendance(att);
      setAttendanceSummary(attSum);
      setMessages(msgs);
      setSelectedStudentId((prev) => prev || st[0]?.id || "");
      setLastUpdated(new Date());
    } catch (err) {
      setError(formatEmpError(err));
    } finally {
      setRefreshing(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!selectedStudentId || sampleMode) {
      setGuardians([]);
      return;
    }
    let mounted = true;
    void empApi
      .listGuardians(selectedStudentId)
      .then((g) => {
        if (mounted) setGuardians(g);
      })
      .catch(() => {
        if (mounted) setGuardians([]);
      });
    return () => {
      mounted = false;
    };
  }, [selectedStudentId, sampleMode]);

  const filteredStudents =
    selectedClassFilter === "all"
      ? students
      : students.filter((s) => s.class_id === selectedClassFilter);

  const selectedStudent =
    filteredStudents.find((s) => s.id === selectedStudentId) ??
    filteredStudents[0] ??
    students[0] ??
    null;

  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const selectedClassName = sampleMode
    ? "Middle Class"
    : (selectedStudent?.class_id && classMap.get(selectedStudent.class_id)) ||
      "Nursery";

  const primaryGuardian = guardians[0] ?? null;

  const liveDomainProgress = computeEcDomainProgress(
    domains,
    milestones,
    selectedStudent?.id,
  );
  const allLiveDomainProgress = computeEcDomainProgress(domains, milestones);
  const scoredDomains = allLiveDomainProgress.filter((d) => d.count > 0);
  const liveMasteryPct =
    scoredDomains.length > 0
      ? Math.round(
          scoredDomains.reduce((s, d) => s + d.percent, 0) /
            scoredDomains.length,
        )
      : 0;

  const domainProgress = sampleMode ? SAMPLE_DOMAINS : liveDomainProgress;
  const overallMasteryPct = sampleMode ? 85 : liveMasteryPct;

  const studentMilestones = milestones.filter(
    (m) => !selectedStudent || m.student_id === selectedStudent.id,
  );
  const nextMilestone =
    studentMilestones.find((m) => m.rating !== "achieved") ??
    studentMilestones[0] ??
    null;

  const studentAllergies = allergies.filter(
    (a) => !selectedStudent || a.student_id === selectedStudent.id,
  );
  const studentAttendance = attendance.filter(
    (a) => !selectedStudent || a.student_id === selectedStudent.id,
  );

  const visibleCareLogs = sampleMode
    ? SAMPLE_CARE_LOGS
    : careLogs
        .filter(
          (c) => !selectedDate || c.log_date === selectedDate || careLogs.length <= 6,
        )
        .filter((c) => {
          if (selectedClassFilter === "all") return true;
          const pupil = students.find((s) => s.id === c.student_id);
          return pupil?.class_id === selectedClassFilter;
        })
        .slice(0, 6);

  const livePendingPickups = pickups.filter((p) => !p.checked_out_at).length;
  const liveClearedPickups = pickups.length - livePendingPickups;

  const enrolledCount = sampleMode ? 28 : filteredStudents.length;
  const classCount = sampleMode ? SAMPLE_CLASSES.length : Math.max(1, classes.length);
  const presentCount = sampleMode ? 26 : attendanceSummary?.present ?? 0;
  const attTotal = sampleMode ? 28 : attendanceSummary?.total ?? 0;
  const attRatePct =
    attTotal > 0 ? Math.round((presentCount / attTotal) * 100) : 0;

  const totalGateLogs = sampleMode ? 14 : pickups.length;
  const pendingPickups = sampleMode ? 2 : livePendingPickups;
  const clearedPickups = sampleMode ? 12 : liveClearedPickups;
  const clearancePct =
    totalGateLogs > 0 ? Math.round((clearedPickups / totalGateLogs) * 100) : 100;

  const totalObservations = sampleMode ? 20 : milestones.length;

  const selectedFullName = sampleMode
    ? "Aisha Nakato"
    : selectedStudent
      ? `${selectedStudent.first_name} ${selectedStudent.last_name}`.trim()
      : null;

  const insightTitle = buildEcInsight(
    selectedFullName,
    domainProgress,
    pendingPickups,
  );

  const initials = sampleMode
    ? "AN"
    : selectedStudent
      ? `${selectedStudent.first_name[0] ?? ""}${selectedStudent.last_name[0] ?? ""}`.toUpperCase()
      : "EC";

  const hasGateOrAttendanceActivity = totalGateLogs > 0 || attTotal > 0;
  const absentCount = Math.max(0, attTotal - presentCount);
  const gateDonutSlices = [
    {
      label: "Checked Out",
      count: clearedPickups,
      percent:
        clearedPickups + pendingPickups + absentCount > 0
          ? Math.round(
              (clearedPickups /
                (clearedPickups + pendingPickups + absentCount)) *
                100,
            )
          : 0,
      color: DASHBOARD_PALETTE.positive,
    },
    {
      label: "Pending Pick-Up",
      count: pendingPickups,
      percent:
        clearedPickups + pendingPickups + absentCount > 0
          ? Math.round(
              (pendingPickups /
                (clearedPickups + pendingPickups + absentCount)) *
                100,
            )
          : 0,
      color: DASHBOARD_PALETTE.caution,
    },
    {
      label: "Absent / Unmarked",
      count: absentCount,
      percent:
        clearedPickups + pendingPickups + absentCount > 0
          ? Math.round(
              (absentCount / (clearedPickups + pendingPickups + absentCount)) *
                100,
            )
          : 0,
      color: DASHBOARD_PALETTE.context,
    },
  ];

  const classDistributionItems = sampleMode
    ? SAMPLE_CLASSES.map((c, idx) => ({
        label: c.name,
        value: c.count,
        displayValue: `${c.count} pupils`,
        highlight: idx === 0,
      }))
    : classes.map((cls) => {
        const count = students.filter((s) => s.class_id === cls.id).length;
        return {
          label: cls.name,
          value: count,
          displayValue: `${count} pupils`,
        };
      });

  const shownMessages = sampleMode ? SAMPLE_MESSAGES : messages.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Top Filters & Metadata */}
      <DashboardTopBar
        title="Early Childhood Overview"
        badge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0077BB]/10 border border-[#0077BB]/25 text-[#0077BB] text-xs font-semibold">
            <Baby className="w-3.5 h-3.5" />
            Early Childhood Edition
          </span>
        }
        tagline="Nurture. Track. Grow."
        periodLabel={`${status.active_year?.name ?? "2026"} · ${
          status.active_term?.name ?? "Term 1"
        }`}
        lastUpdated={lastUpdated}
        onRefresh={() => void loadData()}
        refreshing={refreshing}
        sampleMode={sampleMode}
        onToggleSample={() => setSampleMode((v) => !v)}
        filters={
          <>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="date"
                aria-label="Filter date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
              />
            </label>
            <select
              aria-label="Filter by class"
              value={selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="all">All Classes</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Select child"
              value={selectedStudent?.id ?? ""}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              disabled={sampleMode}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 w-full sm:w-auto sm:min-w-[180px] disabled:opacity-60"
            >
              {students.length === 0 && !sampleMode && (
                <option value="">No Early Childhood pupils</option>
              )}
              {sampleMode && <option value="">Aisha Nakato (Sample)</option>}
              {!sampleMode &&
                filteredStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.first_name} {s.last_name}
                  </option>
                ))}
            </select>
          </>
        }
      />

      {error && (
        <div className="p-3 rounded-lg bg-[#CC3311]/10 border border-[#CC3311]/25 text-sm text-[#CC3311]">
          {error}
        </div>
      )}

      {sampleMode && (
        <div className="bg-[#EE7733]/10 border border-[#EE7733]/30 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-medium text-slate-900">
            <Sparkles className="w-4 h-4 text-[#EE7733]" />
            <span>
              <strong>Sample Preview — Local Database Unchanged:</strong> Showing
              sample Ugandan Nursery analytics. Switch back anytime to manage
              live pupils.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSampleMode(false)}
            className="px-3 py-1 rounded-lg bg-white border border-slate-300 text-slate-800 font-semibold hover:bg-slate-50"
          >
            Back to Live Data
          </button>
        </div>
      )}

      {!sampleMode && students.length === 0 && (
        <div className="bg-white rounded-xl border border-slate-200/90 border-l-4 border-l-[#0077BB] shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900">
              Ready to Begin — Add Your First Nursery Pupils
            </h2>
            <p className="text-xs text-slate-600 max-w-2xl">
              Your Early Childhood SQLite database is initialized and clean. Admit
              your first pupil to track milestones and attendance, or preview the
              full analytics dashboard with sample data.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate("people")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Admit First Child</span>
            </button>
            <button
              type="button"
              onClick={() => setSampleMode(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#0077BB]" />
              <span>Preview Sample Analytics</span>
            </button>
          </div>
        </div>
      )}

      {/* Level-1 Headline KPI Strip (Benchmarked) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          featured
          label="Children Enrolled"
          value={enrolledCount}
          comparison={`Target cohort across ${classCount} nursery classes`}
          status={enrolledCount > 0 ? "on_track" : "neutral"}
          statusLabel={enrolledCount > 0 ? "Active" : "Empty"}
          progressPct={enrolledCount > 0 ? Math.min(100, enrolledCount * 3) : 0}
          icon={<Users className="w-5 h-5" />}
          onClick={() => onNavigate("people")}
        />
        <KpiCard
          label="Attendance Rate"
          value={attTotal > 0 ? `${attRatePct}%` : "0%"}
          comparison={
            attTotal > 0
              ? `${presentCount} of ${attTotal} marked present vs 95% target`
              : `No roll call marked yet on ${selectedDate}`
          }
          status={
            attTotal === 0
              ? "neutral"
              : attRatePct >= 95
                ? "on_track"
                : attRatePct >= 80
                  ? "caution"
                  : "alert"
          }
          statusLabel={
            attTotal === 0
              ? "Pending"
              : attRatePct >= 95
                ? "On Target"
                : "Below 95%"
          }
          progressPct={attRatePct}
          targetPct={95}
          icon={<CheckCircle2 className="w-5 h-5" />}
          onClick={() => onNavigate("attendance")}
        />
        <KpiCard
          label="Pending Pick-Ups"
          value={pendingPickups}
          comparison={`${totalGateLogs} gate logs today (${clearancePct}% cleared) · Target: 0 pending`}
          status={pendingPickups === 0 ? "on_track" : "caution"}
          statusLabel={pendingPickups === 0 ? "All Cleared" : "In Care"}
          progressPct={clearancePct}
          targetPct={100}
          icon={<ShieldCheck className="w-5 h-5" />}
          onClick={() => onNavigate("early_childhood")}
        />
        <KpiCard
          label="Milestone Mastery"
          value={`${overallMasteryPct}%`}
          comparison={`${totalObservations} observations recorded vs 80% benchmark`}
          status={
            totalObservations === 0
              ? "neutral"
              : overallMasteryPct >= 80
                ? "on_track"
                : "caution"
          }
          statusLabel={
            totalObservations === 0
              ? "No Logs"
              : overallMasteryPct >= 80
                ? "On Track"
                : "Developing"
          }
          progressPct={overallMasteryPct}
          targetPct={80}
          icon={<Star className="w-5 h-5" />}
          onClick={() => onNavigate("early_childhood")}
        />
      </div>

      {/* Level-2 Visual Analytics: Domain Bullet Bars + Gate & Cohort Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 min-w-0">
          <ChartCard
            insightTitle={insightTitle}
            metricUnit="Domain mastery percentage vs. 80% target benchmark (tick mark)"
            sourceLabel={
              sampleMode
                ? "Source: Sample Early Childhood dataset (not persisted)"
                : "Source: Local SQLite database"
            }
            action={
              <div className="flex flex-wrap gap-1.5 text-xs font-medium">
                {(
                  [
                    { id: "development", label: "Domains" },
                    { id: "attendance", label: "Attendance" },
                    { id: "notes", label: "Notes" },
                    { id: "medical", label: "Medical" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setProfileTab(tab.id)}
                    className={`px-2.5 py-1 rounded-md border transition-colors ${
                      profileTab === tab.id
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            }
          >
            <div className="space-y-4">
              {/* Compact Selected Child Quick Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold shrink-0">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {selectedFullName ?? "No Pupil Selected"}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#0077BB]/10 text-[#0077BB] border border-[#0077BB]/20 text-[11px] font-semibold capitalize">
                        {sampleMode
                          ? "Active"
                          : selectedStudent?.status ?? "Ready"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {sampleMode
                        ? "4 years 2 months · Middle Class · Guardian: Sarah Nakato"
                        : `${computeAgeLabel(selectedStudent?.date_of_birth ?? null)} · ${selectedClassName} · Guardian: ${primaryGuardian?.full_name ?? "Not linked"}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate("people")}
                    className="px-3 py-1.5 rounded-lg bg-[#0077BB] hover:bg-[#005F96] text-white text-xs font-semibold"
                  >
                    View Guardian
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate("early_childhood")}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Log Activity</span>
                  </button>
                </div>
              </div>

              {profileTab === "development" && (
                <div className="space-y-3.5 py-1">
                  {domainProgress.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No developmental domains configured yet.
                    </p>
                  ) : (
                    domainProgress.slice(0, 4).map((item, idx) => {
                      const vis =
                        DOMAIN_VISUALS[idx % DOMAIN_VISUALS.length] ??
                        DOMAIN_VISUALS[0]!;
                      return (
                        <DomainProgressBar
                          key={item.id}
                          icon={vis.icon}
                          iconBgClass={vis.iconBgClass}
                          label={item.name}
                          percent={item.percent}
                          targetPercent={80}
                        />
                      );
                    })
                  )}
                </div>
              )}

              {profileTab === "attendance" && (
                <div className="space-y-2 text-xs">
                  {sampleMode ? (
                    <div className="divide-y divide-slate-100">
                      <div className="py-2 flex justify-between">
                        <span className="font-medium text-slate-800">
                          Aisha Nakato · Morning Check-In
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#009988]/10 text-[#009988] font-semibold">
                          Present
                        </span>
                      </div>
                      <div className="py-2 flex justify-between">
                        <span className="font-medium text-slate-800">
                          Aisha Nakato · Afternoon Session
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#009988]/10 text-[#009988] font-semibold">
                          Present
                        </span>
                      </div>
                    </div>
                  ) : studentAttendance.length === 0 ? (
                    <p className="text-slate-500 py-4">
                      No attendance marks recorded for this date.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {studentAttendance.slice(0, 5).map((rec) => (
                        <div key={rec.id} className="py-2 flex justify-between">
                          <span className="font-medium text-slate-800">
                            {rec.student_name} · {rec.session_code}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 capitalize">
                            {rec.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {profileTab === "notes" && (
                <div className="space-y-2 text-xs">
                  {sampleMode ? (
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                      <div className="font-medium text-slate-800">
                        Recognise 10 basic shapes (Today)
                      </div>
                      <div className="text-slate-600 mt-0.5">
                        Correctly sorted circle, square, and triangle during
                        morning Montessori table work.
                      </div>
                    </div>
                  ) : studentMilestones.length === 0 ? (
                    <p className="text-slate-500 py-4">No caregiver notes yet.</p>
                  ) : (
                    studentMilestones.slice(0, 4).map((m) => (
                      <div key={m.id} className="p-2.5 rounded-lg bg-slate-50">
                        <div className="font-medium text-slate-800">
                          {m.milestone_text} ({m.observed_at})
                        </div>
                        <div className="text-slate-600 mt-0.5">
                          {m.caregiver_note ?? "No additional note."}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {profileTab === "medical" && (
                <div className="space-y-2 text-xs">
                  {studentAllergies.length === 0 || sampleMode ? (
                    <p className="text-slate-500 py-4">
                      No medical or allergy alerts recorded.
                    </p>
                  ) : (
                    studentAllergies.map((al) => (
                      <div
                        key={al.id}
                        className="p-2.5 rounded-lg bg-[#CC3311]/10 border border-[#CC3311]/25 flex justify-between items-center"
                      >
                        <div className="flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 text-[#CC3311] shrink-0 mt-0.5" />
                          <div>
                            <div className="font-semibold text-slate-900">
                              {al.title} ({al.severity ?? "alert"})
                            </div>
                            <div className="text-slate-700">
                              {al.action_plan ?? "Follow nurse care plan."}
                            </div>
                          </div>
                        </div>
                        <span className="uppercase font-semibold text-[#CC3311]">
                          {al.category}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </ChartCard>
        </div>

        <div className="xl:col-span-5 min-w-0">
          <ChartCard
            insightTitle={
              hasGateOrAttendanceActivity
                ? "Daily Care & Gate Clearance Status"
                : "Enrolment Distribution by Nursery Class"
            }
            metricUnit={
              hasGateOrAttendanceActivity
                ? "Check-outs completed vs. pending pick-ups & unmarked pupils"
                : "Active headcount per configured Early Childhood class"
            }
            sourceLabel={
              sampleMode
                ? "Source: Sample Early Childhood dataset (not persisted)"
                : "Source: Local SQLite database"
            }
          >
            <div className="space-y-4">
              {hasGateOrAttendanceActivity ? (
                <DonutChart
                  slices={gateDonutSlices}
                  centerValue={`${clearancePct}%`}
                  centerLabel="Cleared"
                />
              ) : (
                <HorizontalRankedBarChart
                  items={classDistributionItems}
                  unitLabel="Pupils"
                  emptyText="No nursery classes or enrolment records yet."
                />
              )}

              <div className="rounded-lg bg-[#EE7733]/10 border border-[#EE7733]/25 p-3 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900">
                  <span className="inline-flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 text-[#EE7733]" />
                    <span>Next Milestone Target</span>
                  </span>
                  {!sampleMode && (
                    <span className="text-[11px] font-medium text-slate-600">
                      {studentAllergies.length} allergy alerts
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-700">
                  {sampleMode
                    ? "Count & match objects 1–20 (Cognitive & Numeracy)"
                    : nextMilestone
                      ? `${nextMilestone.milestone_text} (${nextMilestone.domain_name})`
                      : "Record first observation in Care & Activities."}
                </p>
              </div>
            </div>
          </ChartCard>
        </div>
      </div>

      {/* Level-3 Supporting Detail: Daily Care Logs & Guardian Messages */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 min-w-0 bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-500" />
              <span>Daily Care Activities ({visibleCareLogs.length})</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("early_childhood")}
              className="text-xs font-semibold text-[#0077BB] hover:underline"
            >
              Open Full Care Log →
            </button>
          </div>
          {visibleCareLogs.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No daily care logs recorded yet. Log meals, naps, or circle time in{" "}
              <strong>Care &amp; Activities</strong>.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Date</th>
                    <th className="py-2.5 px-4 font-medium">Child</th>
                    <th className="py-2.5 px-4 font-medium">Care Summary</th>
                    <th className="py-2.5 px-4 font-medium">Mood</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleCareLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 text-slate-600 tabular-nums">
                        {log.log_date}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {log.student_name}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {log.nap_minutes
                          ? `${log.nap_minutes}m nap`
                          : "Daily routine"}
                        {log.incident_note ? ` · ${log.incident_note}` : ""}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 rounded-full bg-[#009988]/10 text-[#009988] border border-[#009988]/25 font-medium">
                          {log.mood ?? "Completed"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="xl:col-span-4 min-w-0 bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Guardian Messages
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("communication")}
              className="text-xs font-semibold text-[#0077BB] hover:underline"
            >
              View All →
            </button>
          </div>
          {shownMessages.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              No recent guardian messages logged.
            </p>
          ) : (
            <div className="space-y-2.5">
              {shownMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">
                      {msg.subject ?? msg.channel.toUpperCase()}
                    </span>
                    <span className="text-slate-400 tabular-nums">
                      {msg.created_at.slice(0, 10)}
                    </span>
                  </div>
                  <p className="text-slate-600 truncate mt-1">{msg.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
