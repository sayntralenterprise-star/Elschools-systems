import { useState, type ReactNode } from "react";
import {
  Banknote,
  Check,
  ChevronDown,
  ClipboardCheck,
  DatabaseBackup,
  GraduationCap,
  Menu,
  RefreshCw,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import {
  COMPARISON_ROWS,
  EDITIONS,
  FAQS,
  PRICING_PILLARS,
  SHARED_CORE_FEATURES,
  type EditionId,
} from "../data/editions";

const PORTAL_URL = "http://localhost:5174/";

const PRIMARY_BTN =
  "inline-flex items-center justify-center bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium px-5 py-2.5 rounded-md transition-colors";

const SECONDARY_BTN =
  "inline-flex items-center justify-center border border-slate-300 hover:bg-slate-50 text-slate-900 text-sm font-medium px-5 py-2.5 rounded-md transition-colors";

function Section({
  id,
  muted = false,
  children,
}: {
  id: string;
  muted?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={`py-16 sm:py-24 ${muted ? "bg-slate-50" : "bg-white"}`}
    >
      <div className="max-w-6xl mx-auto px-6">{children}</div>
    </section>
  );
}

function SectionHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="max-w-2xl space-y-3">
      {eyebrow && (
        <p className="text-sm font-medium text-blue-700">{eyebrow}</p>
      )}
      <h2 className="text-3xl font-semibold tracking-tight text-slate-900">
        {title}
      </h2>
      {subtitle && (
        <p className="text-base text-slate-600 leading-7">{subtitle}</p>
      )}
    </div>
  );
}

function Nav() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4 sm:gap-6">
        <a
          href="#top"
          className="inline-flex items-center gap-2 font-semibold text-slate-900 text-base shrink-0"
        >
          <GraduationCap className="w-5 h-5 text-blue-700" />
          <span>EduManage Pro</span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm text-slate-600"
        >
          <a href="#editions" className="hover:text-slate-900 transition-colors">
            Editions
          </a>
          <a href="#features" className="hover:text-slate-900 transition-colors">
            Features
          </a>
          <a href="#compare" className="hover:text-slate-900 transition-colors">
            Compare
          </a>
          <a href="#pricing" className="hover:text-slate-900 transition-colors">
            Pricing
          </a>
          <a href="#faq" className="hover:text-slate-900 transition-colors">
            FAQ
          </a>
        </nav>

        <div className="hidden md:flex items-center gap-3 shrink-0">
          <a
            href={PORTAL_URL}
            target="_blank"
            rel="noreferrer"
            className={SECONDARY_BTN}
          >
            Sign in
          </a>
          <a href="#contact" className={PRIMARY_BTN}>
            Get started
          </a>
        </div>

        <button
          type="button"
          onClick={() => setMobileNavOpen((v) => !v)}
          aria-expanded={mobileNavOpen}
          aria-label={mobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
          className="md:hidden p-2 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50"
        >
          {mobileNavOpen ? (
            <X className="w-5 h-5" />
          ) : (
            <Menu className="w-5 h-5" />
          )}
        </button>
      </div>

      {mobileNavOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-6 py-4 space-y-3">
          <nav
            aria-label="Mobile navigation"
            className="flex flex-col space-y-2.5 text-sm text-slate-700"
          >
            {[
              { href: "#editions", label: "Editions" },
              { href: "#features", label: "Features" },
              { href: "#compare", label: "Compare" },
              { href: "#pricing", label: "Pricing" },
              { href: "#faq", label: "FAQ" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className="py-1 hover:text-slate-900 transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row gap-2.5">
            <a
              href={PORTAL_URL}
              target="_blank"
              rel="noreferrer"
              className={SECONDARY_BTN}
            >
              Sign in
            </a>
            <a
              href="#contact"
              onClick={() => setMobileNavOpen(false)}
              className={PRIMARY_BTN}
            >
              Get started
            </a>
          </div>
        </div>
      )}
    </header>
  );
}

function ProductFrame() {
  const stats = [
    { label: "Students", value: "1,248" },
    { label: "Fees collected", value: "UGX 84.2M" },
    { label: "Attendance today", value: "96%" },
  ];

  return (
    <div className="mt-16 max-w-5xl mx-auto rounded-lg border border-slate-200 shadow-sm bg-white overflow-hidden">
      <div className="h-9 px-4 border-b border-slate-200 flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-slate-200" />
        <span className="w-2.5 h-2.5 rounded-full bg-slate-200" />
        <span className="w-2.5 h-2.5 rounded-full bg-slate-200" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[12rem_1fr]">
        <div className="hidden md:block w-48 border-r border-slate-200 bg-slate-50 p-4 space-y-3 text-left">
          <div className="px-2.5 py-1.5 rounded-md bg-white border border-slate-200 text-sm font-medium text-slate-900">
            Overview
          </div>
          <div className="px-2.5 py-2">
            <div className="h-2.5 w-24 rounded bg-slate-200" />
          </div>
          <div className="px-2.5 py-2">
            <div className="h-2.5 w-28 rounded bg-slate-200" />
          </div>
          <div className="px-2.5 py-2">
            <div className="h-2.5 w-20 rounded bg-slate-200" />
          </div>
          <div className="px-2.5 py-2">
            <div className="h-2.5 w-24 rounded bg-slate-200" />
          </div>
          <div className="px-2.5 py-2">
            <div className="h-2.5 w-16 rounded bg-slate-200" />
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6 text-left">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="bg-white border border-slate-200 rounded-lg p-5 space-y-1"
              >
                <p className="text-sm text-slate-500">{stat.label}</p>
                <p className="text-2xl font-semibold tracking-tight text-slate-900">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <svg
              viewBox="0 0 640 180"
              className="w-full h-44"
              role="img"
              aria-label="Enrolment and attendance overview trend"
            >
              <line x1="0" y1="45" x2="640" y2="45" stroke="#e2e8f0" strokeWidth="1" />
              <line x1="0" y1="95" x2="640" y2="95" stroke="#e2e8f0" strokeWidth="1" />
              <line x1="0" y1="145" x2="640" y2="145" stroke="#e2e8f0" strokeWidth="1" />
              <path
                d="M 0 135 C 90 128, 160 112, 230 105 C 310 97, 390 76, 470 68 C 540 60, 595 44, 640 36 L 640 165 L 0 165 Z"
                fill="#1d4ed8"
                fillOpacity="0.08"
              />
              <path
                d="M 0 135 C 90 128, 160 112, 230 105 C 310 97, 390 76, 470 68 C 540 60, 595 44, 640 36"
                fill="none"
                stroke="#1d4ed8"
                strokeWidth="2.5"
              />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section id="top" className="bg-white pt-16 pb-20 sm:pt-24 sm:pb-24">
      <div className="max-w-6xl mx-auto px-6">
        <div className="max-w-3xl mx-auto text-center space-y-6">
          <p className="text-sm font-medium text-blue-700">
            School management software for Uganda
          </p>
          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900">
            One platform for every level of education.
          </h1>
          <p className="text-base text-slate-600 leading-7">
            EduManage Pro runs fully offline on your school computer. Choose the
            edition that matches your school — from nursery to university — and
            own it with a one-time licence and lifetime updates.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <a href="#editions" className={PRIMARY_BTN}>
              Explore editions
            </a>
            <a href="#compare" className={SECONDARY_BTN}>
              Compare plans
            </a>
          </div>
          <p className="text-sm text-slate-500">
            Works offline · Unlimited staff accounts · Your data, always exportable
          </p>
        </div>

        <ProductFrame />
      </div>
    </section>
  );
}

function Editions({
  selectedEdition,
  onSelectEdition,
}: {
  selectedEdition: EditionId;
  onSelectEdition: (id: EditionId) => void;
}) {
  const active =
    EDITIONS.find((e) => e.id === selectedEdition) ?? EDITIONS[1]!;

  return (
    <Section id="editions" muted>
      <div className="space-y-10">
        <SectionHeader
          eyebrow="Editions"
          title="Choose the edition that fits your school"
          subtitle="Start with the academic workflows built for your institution level. Every edition includes the complete Shared Core."
        />

        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="Editions"
        >
          {EDITIONS.map((ed) => {
            const isActive = ed.id === active.id;
            return (
              <button
                key={ed.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectEdition(ed.id)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-white border border-slate-200 text-slate-900"
                    : "text-slate-600 hover:text-slate-900 border border-transparent"
                }`}
              >
                {ed.name}
              </button>
            );
          })}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div className="space-y-5">
            <div className="space-y-2">
              <h3 className="text-2xl font-semibold tracking-tight text-slate-900">
                {active.name}
              </h3>
              <p className="text-base text-slate-500">{active.tagline}</p>
            </div>

            <p className="text-base text-slate-600 leading-7">
              {active.description}
            </p>

            <p className="text-sm text-slate-500">
              <span className="font-medium text-slate-900">Best for:</span>{" "}
              {active.bestFor}
            </p>

            <p className="text-sm text-slate-500">
              <span className="font-medium text-slate-900">
                Windows installer:
              </span>{" "}
              <span className="font-mono text-slate-900">
                {active.installerName}
              </span>
            </p>

            <div className="pt-2">
              <a href="#contact" className={PRIMARY_BTN}>
                Get this edition
              </a>
            </div>
          </div>

          <div className="space-y-6">
            <h4 className="text-sm font-medium text-slate-900">
              What&apos;s included
            </h4>

            <ul className="space-y-4">
              {active.included.map((item) => (
                <li key={item.title} className="flex items-start gap-3">
                  <Check className="w-4 h-4 text-blue-700 shrink-0 mt-1" />
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-slate-900">
                      {item.title}
                    </div>
                    {item.detail && (
                      <div className="text-sm text-slate-500">{item.detail}</div>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            <div className="pt-5 border-t border-slate-200">
              <p className="text-sm text-slate-500">
                Plus everything in the{" "}
                <a
                  href="#features"
                  className="text-blue-700 hover:underline font-medium"
                >
                  Shared Core
                </a>
                .
              </p>
            </div>
          </div>
        </div>

        <p className="text-center text-sm text-slate-500">
          Running more than one level? The{" "}
          <button
            type="button"
            onClick={() => onSelectEdition("institution_suite")}
            className="text-blue-700 hover:underline font-medium"
          >
            Institution Suite
          </button>{" "}
          includes every edition in one system.
        </p>
      </div>
    </Section>
  );
}

function featureIcon(id: string) {
  switch (id) {
    case "offline":
      return <WifiOff className="w-5 h-5 text-blue-700" />;
    case "users":
      return <Users className="w-5 h-5 text-blue-700" />;
    case "finance":
      return <Banknote className="w-5 h-5 text-blue-700" />;
    case "admissions":
      return <ClipboardCheck className="w-5 h-5 text-blue-700" />;
    case "backups":
      return <DatabaseBackup className="w-5 h-5 text-blue-700" />;
    default:
      return <RefreshCw className="w-5 h-5 text-blue-700" />;
  }
}

function Features() {
  return (
    <Section id="features">
      <div className="space-y-12">
        <SectionHeader
          eyebrow="Included in every edition"
          title="Everything a school needs, built in"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {SHARED_CORE_FEATURES.map((feat) => (
            <div key={feat.id} className="space-y-3">
              <div className="w-10 h-10 rounded-md bg-blue-50 flex items-center justify-center">
                {featureIcon(feat.id)}
              </div>
              <h3 className="text-lg font-semibold text-slate-900">
                {feat.title}
              </h3>
              <p className="text-base text-slate-600 leading-7">{feat.body}</p>
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

function CompareCell({ value }: { value: boolean | "Optional" }) {
  if (value === true) {
    return (
      <span className="inline-flex items-center justify-center">
        <Check className="w-4 h-4 text-blue-700" />
      </span>
    );
  }
  if (value === false) {
    return <span className="text-slate-300">—</span>;
  }
  return <span className="text-sm text-slate-500">Optional</span>;
}

function Compare() {
  return (
    <Section id="compare" muted>
      <div className="space-y-10">
        <SectionHeader title="Compare editions" />

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[720px]">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-4 px-6 font-medium">Feature</th>
                  <th className="py-4 px-4 font-medium text-center">
                    Early Childhood
                  </th>
                  <th className="py-4 px-4 font-medium text-center">Primary</th>
                  <th className="py-4 px-4 font-medium text-center">
                    Secondary
                  </th>
                  <th className="py-4 px-4 font-medium text-center">
                    Higher Ed
                  </th>
                  <th className="py-4 px-4 font-medium text-center">Suite</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature}>
                    <td className="py-4 px-6 text-slate-900 font-medium">
                      {row.feature}
                    </td>
                    <td className="py-4 px-4 text-center">
                      <CompareCell value={row.early_childhood} />
                    </td>
                    <td className="py-4 px-4 text-center">
                      <CompareCell value={row.primary} />
                    </td>
                    <td className="py-4 px-4 text-center">
                      <CompareCell value={row.secondary} />
                    </td>
                    <td className="py-4 px-4 text-center">
                      <CompareCell value={row.higher_ed} />
                    </td>
                    <td className="py-4 px-4 text-center">
                      <CompareCell value={row.institution_suite} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Section>
  );
}

function Pricing() {
  return (
    <Section id="pricing">
      <div className="space-y-12">
        <SectionHeader
          title="Simple, fair pricing"
          subtitle="Pay once for the software. Add cloud or AI only if you want them."
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PRICING_PILLARS.map((pillar) => (
            <div
              key={pillar.id}
              className="bg-white border border-slate-200 rounded-lg p-8 flex flex-col justify-between gap-8"
            >
              <div className="space-y-6">
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold text-slate-900">
                    {pillar.name}
                  </h3>
                  <p className="text-sm text-slate-500">{pillar.billing}</p>
                </div>

                <ul className="space-y-3">
                  {pillar.items.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-sm text-slate-600"
                    >
                      <Check className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <a href="#contact" className={`${SECONDARY_BTN} w-full`}>
                Contact sales
              </a>
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

function Faq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <Section id="faq" muted>
      <div className="max-w-3xl space-y-10">
        <SectionHeader title="Frequently asked questions" />

        <div>
          {FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.question} className="border-b border-slate-200">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left text-base font-medium text-slate-900"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-400 shrink-0 transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="pb-5 text-base text-slate-600 leading-7">
                    {item.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Section>
  );
}

function Cta() {
  return (
    <Section id="contact">
      <div className="rounded-lg bg-slate-950 px-6 sm:px-10 py-16 text-center space-y-6">
        <div className="max-w-xl mx-auto space-y-3">
          <h2 className="text-3xl font-semibold tracking-tight text-white">
            Ready to modernise your school?
          </h2>
          <p className="text-base text-slate-300 leading-7">
            Book a walkthrough for your school level or activate an existing
            institution licence in the portal.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <a href="mailto:sales@edumanage.pro" className={PRIMARY_BTN}>
            Request a demo
          </a>
          <a
            href={PORTAL_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center border border-slate-700 text-white hover:bg-slate-900 text-sm font-medium px-5 py-2.5 rounded-md transition-colors"
          >
            Activate a licence
          </a>
        </div>
      </div>
    </Section>
  );
}

function Footer() {
  return (
    <footer className="bg-white border-t border-slate-200 py-10">
      <div className="max-w-6xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-sm text-slate-900">
            EduManage Pro
          </span>
          <span className="text-sm text-slate-500">© 2026 EduManage Pro</span>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-6 text-sm text-slate-500"
        >
          <a href="#editions" className="hover:text-slate-900 transition-colors">
            Editions
          </a>
          <a href="#features" className="hover:text-slate-900 transition-colors">
            Features
          </a>
          <a href="#pricing" className="hover:text-slate-900 transition-colors">
            Pricing
          </a>
          <a href="#faq" className="hover:text-slate-900 transition-colors">
            FAQ
          </a>
        </nav>
      </div>
    </footer>
  );
}

export function App() {
  const [selectedEdition, setSelectedEdition] = useState<EditionId>("primary");

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Nav />
      <main className="flex-1">
        <Hero />
        <div className="bg-white py-12 border-y border-slate-200">
          <div className="max-w-6xl mx-auto px-6">
            <p className="text-center text-sm text-slate-500">
              Built for nurseries, primary and secondary schools, colleges and
              universities.
            </p>
          </div>
        </div>
        <Editions
          selectedEdition={selectedEdition}
          onSelectEdition={setSelectedEdition}
        />
        <Features />
        <Compare />
        <Pricing />
        <Faq />
        <Cta />
      </main>
      <Footer />
    </div>
  );
}
