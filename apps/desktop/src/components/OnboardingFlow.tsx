import { useEffect, useState } from 'react'
import {
  AppWindow,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpenCheck,
  CheckCircle2,
  Compass,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { SchoolBrandMark } from '@/components/Avatars'
import { Button } from '@/components/ui/button'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import type { SidebarItemId } from '@/data/mockAttendance'
import { WORKSPACE_DISPLAY_NAMES, resolveActiveWorkspace } from '@/data/moduleRegistry'
import { cn } from '@/lib/utils'

interface SplashScreenProps {
  onComplete: () => void
}

const BOOT_STAGES = [
  'Starting offline school engine...',
  'Loading edition policies & grading scales...',
  'Preparing multi-window workspace...',
]

/** Native-feeling desktop splash screen shown on startup or replay. */
export function SplashScreen({ onComplete }: SplashScreenProps) {
  const { school } = useSchoolConfig()
  const [progress, setProgress] = useState(14)
  const [stageIdx, setStageIdx] = useState(0)

  const activeWorkspace = resolveActiveWorkspace(school.editionScope, school.activeLevelFilter)
  const editionLabel = `${WORKSPACE_DISPLAY_NAMES[activeWorkspace]} Edition`

  useEffect(() => {
    const t1 = window.setTimeout(() => {
      setProgress(54)
      setStageIdx(1)
    }, 420)
    const t2 = window.setTimeout(() => {
      setProgress(88)
      setStageIdx(2)
    }, 920)
    const t3 = window.setTimeout(() => {
      setProgress(100)
      onComplete()
    }, 1500)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      window.clearTimeout(t3)
    }
  }, [onComplete])

  return (
    <div
      role="status"
      aria-label="Loading EduManage Pro"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0F2744] p-6 text-white select-none"
    >
      <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-white/15 bg-[#132F52]/90 p-8 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#16A34A] text-lg font-extrabold tracking-tight text-white shadow-lg ring-4 ring-white/10">
          EM
        </div>

        <h1 className="mt-5 text-2xl font-bold tracking-tight text-white">EduManage Pro</h1>
        <p className="mt-1 text-xs font-medium text-[#7DD3FC]">
          {school.schoolName} · {editionLabel}
        </p>

        <div className="mt-6 space-y-2">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-[#38BDF8] transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-white/75">
            <span>{BOOT_STAGES[stageIdx]}</span>
            <span className="font-mono tabular-nums">{progress}%</span>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-[11px] text-white/60">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#4ADE80]" />
            Offline-First Desktop Suite
          </span>
          <button
            type="button"
            onClick={onComplete}
            className="font-medium text-white/80 underline-offset-2 hover:text-white hover:underline"
          >
            Skip
          </button>
        </div>
      </div>
    </div>
  )
}

interface WelcomeScreenProps {
  onStartGlobalSetup: () => void
  onStartWalkthrough: () => void
  onSkipToWorkspace: () => void
}

/** First-run welcome screen introducing edition capabilities, global setup, and guided tour. */
export function WelcomeScreen({
  onStartGlobalSetup,
  onStartWalkthrough,
  onSkipToWorkspace,
}: WelcomeScreenProps) {
  const { school } = useSchoolConfig()
  const activeWorkspace = resolveActiveWorkspace(school.editionScope, school.activeLevelFilter)
  const editionLabel = `${WORKSPACE_DISPLAY_NAMES[activeWorkspace]} Edition`

  const highlights = [
    {
      icon: Layers,
      title: 'Tailored by Edition',
      desc: 'Early Childhood, Primary, Secondary & Higher Ed each expose only the tools relevant to that level.',
    },
    {
      icon: Users,
      title: 'Full Learner Lifecycle',
      desc: 'Admissions, Registration, Class Placement, Core & Elective Enrollments, and automatic term rollover.',
    },
    {
      icon: Award,
      title: 'Flexible Grading & Reports',
      desc: 'PLE Aggregates, UNEB Divisions, CBC, or GPA — with printable school report cards and promotion analytics.',
    },
    {
      icon: Sparkles,
      title: 'elshad.ai & Multi-Window',
      desc: 'Minimalist AI drafting assistant plus independent floating windows for module settings and multitasking.',
    },
  ]

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-[var(--color-canvas)]/95 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl">
        {/* Top Navy Header Strip */}
        <div className="flex items-center justify-between gap-4 bg-[#0F2744] px-6 py-5 text-white">
          <div className="flex items-center gap-3.5">
            <SchoolBrandMark
              shortCode={school.shortCode}
              logoUrl={school.logoUrl}
              schoolName={school.schoolName}
              className="h-11 w-11 shrink-0 ring-2 ring-white/20"
            />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7DD3FC]">
                Welcome to EduManage Pro · {editionLabel}
              </p>
              <h1 className="mt-0.5 text-xl font-bold tracking-tight text-white">
                Set up {school.schoolName} your way
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onSkipToWorkspace}
            aria-label="Close welcome screen"
            className="rounded p-1.5 text-white/70 transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 p-6">
          <p className="text-xs leading-relaxed text-[var(--color-body)]">
            Every school operates differently. Before you begin, run the quick{' '}
            <strong className="text-[var(--color-ink)]">Global School Setup</strong> to pick your
            school name, currency, term/semester schedule, grading policy (PLE, Divisions, CBC, or
            GPA), and custom class labels — or jump straight into a 1-minute guided walkthrough.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {highlights.map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-3.5"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--color-ink)]">{item.title}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[var(--color-muted)]">
                      {item.desc}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Action Row */}
          <div className="flex flex-col-reverse items-center justify-between gap-3 border-t border-[var(--color-border-subtle)] pt-4 sm:flex-row">
            <button
              type="button"
              onClick={onSkipToWorkspace}
              className="text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-ink)]"
            >
              Skip to Dashboard
            </button>

            <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
              <Button type="button" variant="outline" size="sm" onClick={onStartWalkthrough}>
                <Compass className="h-3.5 w-3.5" />
                Take Quick Walkthrough
              </Button>
              <Button type="button" variant="primary" size="sm" onClick={onStartGlobalSetup}>
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Start Global Setup
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

interface WalkthroughStep {
  title: string
  description: string
  targetNav: SidebarItemId
  tip: string
  icon: typeof Compass
}

const WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    title: 'Single-Line Desktop Menu & Editions',
    description:
      'Use the top menu bar (File, Institution, Students, Academics, Finance, Reports, Window, Help, elshad.ai) to jump anywhere. Switch editions in the title bar to see edition-specific modules.',
    targetNav: 'dashboard',
    tip: 'Press Ctrl+K anytime for instant Quick Find across pages and learners.',
    icon: Compass,
  },
  {
    title: 'Admissions, Registration & Term Enrollments',
    description:
      'Onboard learners from Admission -> Registration -> Class Placement -> Term Enrollment. Active students can be auto-rolled into the next term while inactive learners are tracked cleanly.',
    targetNav: 'students',
    tip: 'Open Students -> Directory or Grading -> Subject Enrollment to assign Core & Elective subjects.',
    icon: Users,
  },
  {
    title: 'Assignments, Grading & Report Cards',
    description:
      'Teachers record class assignment/exam marks manually and sync directly into Grading for moderated marksheets, official school report cards, and policy-driven promotion analytics.',
    targetNav: 'exam',
    tip: 'Export sheets and reports natively in PDF, Word (.docx), Excel (.xlsx), or CSV.',
    icon: BookOpenCheck,
  },
  {
    title: 'Multi-Window Workspace & Module Settings',
    description:
      'Open multiple floating windows side-by-side or pop out any module from the Window menu. Module-specific settings open in their own focused window without leaving your current task.',
    targetNav: 'my-institution',
    tip: 'Use the side-by-side tile button in the top-right bar whenever 2+ windows are open.',
    icon: AppWindow,
  },
  {
    title: 'Meet elshad.ai & Global Setup Anytime',
    description:
      'Click elshad.ai next to Help for a minimalist school drafting and reporting assistant. You can also reopen Global School Setup from Institution -> Global School Setup... whenever policies change.',
    targetNav: 'ai-assistant',
    tip: 'Configure elshad.ai privacy preferences and credits via its gear icon.',
    icon: Sparkles,
  },
]

interface WorkspaceWalkthroughProps {
  open: boolean
  onNavigate: (navId: SidebarItemId) => void
  onFinish: () => void
  onClose: () => void
}

/** Interactive guided walkthrough floating neatly above the live workspace. */
export function WorkspaceWalkthrough({
  open,
  onNavigate,
  onFinish,
  onClose,
}: WorkspaceWalkthroughProps) {
  const [stepIdx, setStepIdx] = useState(0)

  useEffect(() => {
    if (!open) return
    const current = WALKTHROUGH_STEPS[stepIdx]
    if (current) {
      onNavigate(current.targetNav)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, stepIdx])

  useEffect(() => {
    if (open) setStepIdx(0)
  }, [open])

  if (!open) return null

  const current = WALKTHROUGH_STEPS[stepIdx] ?? WALKTHROUGH_STEPS[0]!
  const Icon = current.icon
  const isFirst = stepIdx === 0
  const isLast = stepIdx === WALKTHROUGH_STEPS.length - 1

  return (
    <aside
      aria-label="Interactive product walkthrough"
      className="no-print fixed bottom-5 right-5 z-[70] w-[calc(100%-2.5rem)] max-w-sm overflow-hidden rounded-[var(--radius-lg)] border border-[#1B365D]/40 bg-[var(--color-surface)] shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 bg-[#0F2744] px-4 py-2.5 text-white">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Icon className="h-3.5 w-3.5 text-[#7DD3FC]" aria-hidden="true" />
          <span>
            Walkthrough · Step {stepIdx + 1} of {WALKTHROUGH_STEPS.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close walkthrough"
          className="rounded p-0.5 text-white/70 transition-colors hover:bg-white/15 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Progress Bar */}
      <div className="h-1 w-full bg-[var(--color-border-subtle)]">
        <div
          className="h-full bg-[var(--color-accent)] transition-all duration-200"
          style={{ width: `${((stepIdx + 1) / WALKTHROUGH_STEPS.length) * 100}%` }}
        />
      </div>

      {/* Content */}
      <div className="space-y-2.5 p-4 text-xs">
        <h2 className="text-sm font-bold text-[var(--color-ink)]">{current.title}</h2>
        <p className="leading-relaxed text-[var(--color-body)]">{current.description}</p>
        <p className="rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-2.5 py-2 text-[11px] text-[var(--color-muted)]">
          <strong className="text-[var(--color-ink)]">Tip:</strong> {current.tip}
        </p>

        {/* Footer Controls */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-1">
            {WALKTHROUGH_STEPS.map((s, idx) => (
              <button
                key={s.title}
                type="button"
                aria-label={`Go to step ${idx + 1}`}
                onClick={() => setStepIdx(idx)}
                className={cn(
                  'h-1.5 rounded-full transition-all',
                  idx === stepIdx
                    ? 'w-4 bg-[var(--color-accent)]'
                    : 'w-1.5 bg-[var(--color-border)] hover:bg-[var(--color-muted)]'
                )}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              >
                <ArrowLeft className="h-3 w-3" />
                Back
              </Button>
            )}
            {isLast ? (
              <Button type="button" size="sm" variant="primary" onClick={onFinish}>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Finish
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => setStepIdx((i) => Math.min(WALKTHROUGH_STEPS.length - 1, i + 1))}
              >
                Next
                <ArrowRight className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </aside>
  )
}

