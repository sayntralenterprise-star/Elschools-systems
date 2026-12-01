export type EditionId =
  | "early_childhood"
  | "primary"
  | "secondary"
  | "higher_ed"
  | "institution_suite";

export type SingleLevelId = Exclude<EditionId, "institution_suite">;

export interface EditionIncludedItem {
  title: string;
  detail?: string;
}

export interface EditionCatalogItem {
  id: EditionId;
  name: string;
  tagline: string;
  description: string;
  bestFor: string;
  installerName: string;
  included: EditionIncludedItem[];
}

export interface SharedCoreFeature {
  id: string;
  title: string;
  body: string;
}

export interface ComparisonRow {
  feature: string;
  early_childhood: boolean | "Optional";
  primary: boolean | "Optional";
  secondary: boolean | "Optional";
  higher_ed: boolean | "Optional";
  institution_suite: boolean | "Optional";
}

export interface PricingPillar {
  id: string;
  name: string;
  billing: string;
  items: string[];
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const EDITIONS: EditionCatalogItem[] = [
  {
    id: "early_childhood",
    name: "Early Childhood",
    tagline: "Nurture. Track. Grow.",
    description:
      "Built for kindergartens, daycare centres and nursery schools. Keep daily care logs, developmental milestones and verified guardian pick-ups together in one calm desktop workspace.",
    bestFor: "Daycare centres, nurseries and kindergarten classes",
    installerName: "EduManage-Pro-Early-Childhood_0.1.0_x64-setup.exe",
    included: [
      {
        title: "Developmental milestones & progress",
        detail: "Track Social, Language, Motor and Cognitive skills by age band.",
      },
      {
        title: "Authorised pick-up verification",
        detail: "Check children out against approved guardians or admin-verified ID.",
      },
      {
        title: "Daily care & routine logs",
        detail: "Record meals, naps, mood and caregiver observations by class.",
      },
      {
        title: "Medical & allergy alerts",
        detail: "Surface severe allergies and nurse action plans on child profiles.",
      },
      {
        title: "Child attendance registers",
        detail: "Fast morning roll call with absent and late summaries.",
      },
      {
        title: "Guardian communication templates",
        detail: "Keep verified parent contacts, circulars and notes organised.",
      },
    ],
  },
  {
    id: "primary",
    name: "Primary",
    tagline: "Build Strong Foundations.",
    description:
      "Designed for primary schools from P.1 to P.7. Organise streams, allocate teachers and subjects, spot learners who need support early and issue clear term report cards.",
    bestFor: "Primary schools (P.1–P.7) and foundation academies",
    installerName: "EduManage-Pro-Primary_0.1.0_x64-setup.exe",
    included: [
      {
        title: "Classes, streams & subjects",
        detail: "Manage primary year groups, compulsory subjects and teacher assignments.",
      },
      {
        title: "Continuous assessments & exams",
        detail: "Capture midterm and end-of-term marks with draft and locked states.",
      },
      {
        title: "Uganda PLE grading (editable)",
        detail: "Ships with an editable 9-point aggregate and division scale.",
      },
      {
        title: "At-risk learner indicators",
        detail: "Spot passed, at-risk and needs-support pupils across every class.",
      },
      {
        title: "Teacher & headteacher report cards",
        detail: "Generate printable term reports with moderated remarks.",
      },
      {
        title: "Year-end class promotion",
        detail: "Promote cohorts cleanly while keeping past academic history intact.",
      },
    ],
  },
  {
    id: "secondary",
    name: "Secondary",
    tagline: "Excel. Prepare. Achieve.",
    description:
      "Built for O-Level (S.1–S.4) and A-Level (S.5–S.6) secondary schools. Manage subject combinations, run both competency-based and legacy grading scales and lock moderated exam results.",
    bestFor: "O-Level and A-Level secondary schools and colleges",
    installerName: "EduManage-Pro-Secondary_0.1.0_x64-setup.exe",
    included: [
      {
        title: "O-Level & A-Level combinations",
        detail: "Configure S.5–S.6 combinations alongside O-Level electives.",
      },
      {
        title: "Uganda UCE CBC & legacy grading (editable)",
        detail: "Supports 20% school assessment + 80% exam as well as 9-point scales.",
      },
      {
        title: "Uganda UACE principal grading (editable)",
        detail: "Track principal subjects, subsidiaries and General Paper points.",
      },
      {
        title: "Moderation & result locking",
        detail: "Move results from draft to submitted, moderated and locked.",
      },
      {
        title: "Audited mark amendments",
        detail: "Any post-lock correction requires permission and a recorded reason.",
      },
      {
        title: "Division & top performer summaries",
        detail: "Review candidate pass rates, distinctions and class rankings.",
      },
    ],
  },
  {
    id: "higher_ed",
    name: "Higher Education",
    tagline: "Advance. Innovate. Graduate.",
    description:
      "Tailored for universities, polytechnics, nursing schools and tertiary institutes. Enforce prerequisite and credit-unit rules at registration, compute semester GPA and verify graduation clearance.",
    bestFor: "Universities, technical institutes and tertiary colleges",
    installerName: "EduManage-Pro-Higher-Education_0.1.0_x64-setup.exe",
    included: [
      {
        title: "Faculties, departments & programmes",
        detail: "Structure awards, credit requirements and semester credit limits.",
      },
      {
        title: "Prerequisite-checked registration",
        detail: "Verify completed prerequisites and max credits before enrolling.",
      },
      {
        title: "Uganda university 5.0 GPA scale (editable)",
        detail: "Exact semester GPA and cumulative CGPA calculations per senate rules.",
      },
      {
        title: "Academic standing classification",
        detail: "Automatically flag Good Standing, Probation and Dean's List.",
      },
      {
        title: "Finance & graduation clearance",
        detail: "Check earned credits, core courses and unpaid fee balances.",
      },
      {
        title: "Locked official transcripts",
        detail: "Issue verified semester and final academic transcripts.",
      },
    ],
  },
  {
    id: "institution_suite",
    name: "Institution Suite",
    tagline: "Manage All Levels. In One Place.",
    description:
      "Combines Early Childhood, Primary, Secondary and Higher Education in one shared school database. Link siblings across sections under one guardian and manage every level from one executive view.",
    bestFor: "Multi-level campuses combining nursery, primary, secondary or tertiary",
    installerName: "EduManage-Pro-Institution-Suite_0.1.0_x64-setup.exe",
    included: [
      {
        title: "All four level engines included",
        detail: "Run Early Childhood, Primary, Secondary and Higher Ed together.",
      },
      {
        title: "In-app edition switcher",
        detail: "Jump between unified institution KPIs and any level workspace.",
      },
      {
        title: "Shared student & sibling families",
        detail: "Promote pupils from nursery through secondary on one record.",
      },
      {
        title: "Unified UGX fees ledger",
        detail: "One bursar workflow across all sections and sibling invoices.",
      },
      {
        title: "Cross-level attendance & enrolment",
        detail: "Compare enrolment trends and attendance across every level.",
      },
      {
        title: "Consolidated institutional exports",
        detail: "Export full CSV, JSON and document archives in one step.",
      },
    ],
  },
];

export const SHARED_CORE_FEATURES: SharedCoreFeature[] = [
  {
    id: "offline",
    title: "Works fully offline",
    body: "Runs locally on your school computer using an embedded SQLite database. Daily classes, attendance and bursar receipts never stop when internet drops.",
  },
  {
    id: "users",
    title: "Unlimited users",
    body: "Create as many accounts for directors, bursars, registrars, teachers and caregivers as you need with role-based permissions and zero per-user fees.",
  },
  {
    id: "finance",
    title: "Fees & receipts in UGX",
    body: "Manage fee structures, invoices, printed receipts and expenses with an append-only ledger, plus CSV matching for Mobile Money statements.",
  },
  {
    id: "admissions",
    title: "Admissions & attendance",
    body: "Move applicants smoothly from enquiry to enrolled pupil, import rosters from CSV with dry-run checks and mark daily session attendance.",
  },
  {
    id: "backups",
    title: "Backups & full data export",
    body: "Take verified local snapshots and export your school's full CSV, JSON and document archive to USB at any time without restrictions.",
  },
  {
    id: "updates",
    title: "Lifetime updates",
    body: "Activate once online or offline via signed licence files and receive signed software updates with automatic pre-update backups.",
  },
];

export const COMPARISON_ROWS: ComparisonRow[] = [
  {
    feature: "Offline desktop app",
    early_childhood: true,
    primary: true,
    secondary: true,
    higher_ed: true,
    institution_suite: true,
  },
  {
    feature: "Unlimited staff accounts",
    early_childhood: true,
    primary: true,
    secondary: true,
    higher_ed: true,
    institution_suite: true,
  },
  {
    feature: "Fees, invoices & receipts",
    early_childhood: true,
    primary: true,
    secondary: true,
    higher_ed: true,
    institution_suite: true,
  },
  {
    feature: "Backups & data export",
    early_childhood: true,
    primary: true,
    secondary: true,
    higher_ed: true,
    institution_suite: true,
  },
  {
    feature: "Child development & pick-up safety",
    early_childhood: true,
    primary: false,
    secondary: false,
    higher_ed: false,
    institution_suite: true,
  },
  {
    feature: "Class report cards & PLE grading",
    early_childhood: false,
    primary: true,
    secondary: false,
    higher_ed: false,
    institution_suite: true,
  },
  {
    feature: "O/A-Level combinations & UNEB grading",
    early_childhood: false,
    primary: false,
    secondary: true,
    higher_ed: false,
    institution_suite: true,
  },
  {
    feature: "Course registration, GPA & transcripts",
    early_childhood: false,
    primary: false,
    secondary: false,
    higher_ed: true,
    institution_suite: true,
  },
  {
    feature: "Multi-level dashboard",
    early_childhood: false,
    primary: false,
    secondary: false,
    higher_ed: false,
    institution_suite: true,
  },
  {
    feature: "Cloud backup & mobile app",
    early_childhood: "Optional",
    primary: "Optional",
    secondary: "Optional",
    higher_ed: "Optional",
    institution_suite: "Optional",
  },
];

export const PRICING_PILLARS: PricingPillar[] = [
  {
    id: "desktop_licence",
    name: "Desktop licence",
    billing: "One-time payment",
    items: [
      "Perpetual licence owned by the school",
      "Lifetime updates included",
      "Priced by student capacity, not per user",
      "Works 100% offline",
    ],
  },
  {
    id: "cloud_mobile",
    name: "Cloud & Mobile (optional)",
    billing: "Annual subscription",
    items: [
      "Encrypted cloud backup",
      "Sync across school computers",
      "Mobile app for staff",
      "10 GB – 200 GB storage plans",
    ],
  },
  {
    id: "ai_assistant",
    name: "AI Assistant (optional)",
    billing: "Credit-based",
    items: [
      "Draft parent letters & reminders",
      "Class performance & arrears insights",
      "Student data anonymised before sending",
      "You approve every request",
    ],
  },
];

export const FAQS: FaqItem[] = [
  {
    question: "Does it need internet?",
    answer:
      "No. EduManage Pro runs fully offline on your school computer using a local SQLite database. Internet is only needed if you choose optional cloud backups, multi-device sync, mobile access or AI tools.",
  },
  {
    question: "What happens if my computer is replaced?",
    answer:
      "Your licence belongs to your school, not a single piece of hardware. Restore your latest verified backup on the replacement PC and transfer your installation through the Licensing Portal.",
  },
  {
    question: "Do you charge per user?",
    answer:
      "No. Every edition includes unlimited staff accounts for administrators, bursars, registrars and teachers. Licensing is based only on active student capacity.",
  },
  {
    question: "Can I export my data?",
    answer:
      "Yes. Administrators can export the institution's complete records in CSV and JSON formats along with documents at any time, regardless of licence or cloud status.",
  },
  {
    question: "Does it support Uganda's grading systems?",
    answer:
      "Yes. Editable rule packs are included for Uganda PLE grading, Secondary O-Level CBC and legacy UCE, A-Level UACE and university 5.0 GPA so your school can verify or adjust thresholds.",
  },
  {
    question: "How does password reset work offline?",
    answer:
      "Every user role can set or reset their own password directly from the desktop sign-in screen or from the Set Password control in the top account bar while signed in. School administrators can also issue temporary resets in Users & RBAC.",
  },
  {
    question: "Can I upgrade to the Institution Suite later?",
    answer:
      "Yes. Because every edition shares the same core database schema, upgrading to the Institution Suite unlocks additional level workspaces without migrating or losing existing records.",
  },
];

export function recommendEdition(
  selectedLevels: SingleLevelId[],
): EditionCatalogItem {
  const unique = Array.from(new Set(selectedLevels));
  if (unique.length === 1) {
    const match = EDITIONS.find((e) => e.id === unique[0]);
    if (match) return match;
  }
  return EDITIONS.find((e) => e.id === "institution_suite") ?? EDITIONS[4]!;
}
