# 0001. LMSTICK Student Attendance Dashboard

**Date**: 2026-12-02
**Status**: Accepted

## Summary

This spec defines the React web stack and full UI design for the LMSTICK Students Details Attendance dashboard shown in the reference screenshot. We will scaffold a Vite, React, TypeScript, and Tailwind CSS application with shadcn/ui components and Lucide icons, backed by interactive client side state. Every control in the screenshot (sidebar navigation, search, student tabs, KPI summary cards, attendance filters, Create New modal, print, and CSV export) will work against realistic local data so the dashboard feels complete on day one.

## Context

The workspace is a greenfield project with no existing source code, package manifest, or design system. The goal is to build a faithful, interactive React implementation of the LMSTICK Students Details Attendance screen from the provided screenshot (`media_1796228669543_433f29e8.webp`).

Without a written spec, the build step would have to guess the React framework, styling approach, component library, data model, and whether controls such as radio filters, tabs, and action buttons are decorative or interactive. Because this is a pure client side dashboard without a backend server, all data lives in typed local state seeded to match the screenshot (`Mitchell C. Shay`, `Department: Science`, `ID: 2150`, and initial KPI totals of 50 Present, 20 Late, 20 Absent, and 16 Holiday).

## Requirements

**User stories**:
- As an admin user (`Stevne Zone`), I want to view a student's yearly attendance matrix alongside summary KPI cards so that I can inspect attendance patterns at a glance.
- As an admin user, I want to filter or highlight attendance codes (`Present`, `Absent`, `Late`), switch months/years, search records, export CSV, print, and add new attendance entries so that the dashboard supports daily administrative workflows.
- As an admin user, I want to switch between student tabs (`Profile`, `Academic Information`, `Attendance`, `Student Behaviour`) and sidebar sections so that the application behaves like a cohesive school management portal.

**Acceptance criteria**:
- **AC-1**: Scaffolding and layout shell render the LMSTICK sidebar (brand header, collapse toggle, 15 navigation items with `Attendance` active, and pinned `Log Out`), top bar (`Search` input, `Stevne Zone` `Admin` profile, message badge `4`, notification badge `8`), and main content area matching the light visual theme of the screenshot.
- **AC-2**: The Students Details header displays `Students Details`, breadcrumb `Home >> Attendance`, the primary `+ Create New` button, and the 4 tabs (`Profile`, `Academic Information`, `Attendance` active by default, `Student Behaviour`), with switching tabs rendering clean mock views for `Mitchell C. Shay`.
- **AC-3**: The student profile card displays the avatar, `Mitchell C. Shay`, `Department: Science`, `ID: 2150`, and working Print (triggers `window.print()` with clean print styles) and Download (exports the current year's attendance matrix as a `.csv` file) buttons.
- **AC-4**: The 4 KPI summary cards (`Total Present` 50, `Total Late` 20, `Total Absent` 20, `Total Holiday` 16) compute their totals dynamically from the active year's attendance dataset, starting at 50, 20, 20, and 16 on initial load.
- **AC-5**: The legend (`Present: P`, `Late: L`, `Absent: A`, `Holiday: H`), radio filter (`Present`, `Absent`, `Late`, plus clear/show all behavior when reselected or toggled), and period dropdown (`April 2025` plus selectable year/month options) interactively highlight matching attendance codes and the selected month column in the 31 day by 12 month matrix.
- **AC-6**: Clicking `+ Create New` opens a shadcn/ui modal dialog to record or update a date's attendance status (`P`, `L`, `A`, `H`) for a month and day, updating both the matrix cell and the KPI totals immediately with validation for invalid dates (such as February 30).
- **AC-7**: The top bar search input filters or highlights matching months/days or student view feedback cleanly, and the layout adapts gracefully on mobile and tablet screens with a collapsible sidebar drawer and horizontal scroll on the 12 month table.

## Options considered

### Option 1: Vite + React + TypeScript + Tailwind CSS + shadcn/ui + Lucide React

A standard single page React application bundled with Vite, styled via Tailwind CSS utility tokens, using shadcn/ui accessible primitives (Dialog, Tabs, Dropdown, RadioGroup) and Lucide React icons, with typed React state for local data.

**Pros**:
- Fast local development and zero server runtime overhead for a pure client side dashboard.
- Tailwind CSS and shadcn/ui give exact visual control to match the screenshot while keeping dialogs and tabs accessible.
- Typed client state makes it simple to swap in a REST or GraphQL API later.

**Cons**:
- No server side rendering or built in backend API routes if server auth is added later.
- Requires configuring Tailwind CSS and shadcn/ui component primitives during scaffold.

### Option 2: Next.js App Router + TypeScript + Tailwind CSS

A full stack React framework with file based routing and server components.

**Pros**:
- Ready for server side rendering, API routes, and authentication middleware out of the box.

**Cons**:
- Adds server runtime complexity and build weight unnecessary for a local mock data dashboard.

### Option 3: Vite + React + Material UI or Ant Design

Using a batteries included enterprise UI library instead of Tailwind CSS and shadcn/ui.

**Pros**:
- Prebuilt complex table and form widgets with minimal setup.

**Cons**:
- Harder to match the exact visual styling, spacing, and subtle card borders of the LMSTICK screenshot without heavy theme overrides.

## Decision

**Chosen option**: Option 1: Vite + React + TypeScript + Tailwind CSS + shadcn/ui + Lucide React.

We will build the LMSTICK Student Attendance dashboard as a Vite, React, and TypeScript single page application styled with Tailwind CSS, shadcn/ui primitives, and Lucide React icons, powered by interactive in memory mock data (basis: project screenshot and standard client side dashboard architecture).

**Implementation skills**: `eventstrack-dashboard-design` (`local`, `.gemini/config/skills/eventstrack-dashboard-design/SKILL.md`)

## Rationale

The target product is a client side administrative dashboard with a rich 12 month attendance matrix, modal form, and interactive filters, where no backend server exists yet (basis: engineering scope from design conversation). Vite with React and TypeScript starts in seconds, avoids server framework overhead, and pairs cleanly with Tailwind CSS and shadcn/ui to reproduce the exact typography, indigo accents, and card geometry of the LMSTICK screenshot while keeping modals and tabs keyboard accessible.

## Proposed stack

| Layer | Choice | Reason |
|---|---|---|
| Language | TypeScript | Type safe attendance records, status codes, and props |
| Framework | React 18+ with Vite | Fast client side build and hot reload for interactive UI |
| Styling | Tailwind CSS | Exact spacing, colors, and responsive breakpoints |
| UI Primitives | shadcn/ui | Accessible Dialog, Tabs, Select, and Radio controls |
| Icons | Lucide React | Crisp outline icons matching the sidebar, KPIs, and toolbar |
| State | React state + typed seed data | Zero backend dependency with live KPI and matrix updates |

## Feature design

**Data model sketch**:
- `AttendanceCode`: `'P' | 'L' | 'A' | 'H'` (Present, Late, Absent, Holiday)
- `MonthName`: `'January' | 'February' | ... | 'December'`
- `StudentProfile`: `{ id: string; name: string; department: string; email: string; phone: string; year: string; section: string }` (`id: '2150'`, `name: 'Mitchell C. Shay'`, `department: 'Science'`)
- `AttendanceMatrix`: `Record<number, Record<MonthName, Record<number, AttendanceCode | null>>>` (keyed by year, then month, then day 1 to 31)
- `AttendanceEntryInput`: `{ year: number; month: MonthName; day: number; code: AttendanceCode }`

**Value sourcing**:
| Action | Value produced / displayed | Source |
|---|---|---|
| Initial render | Student name, department, ID | Seeded `StudentProfile` constant (`Mitchell C. Shay`, `Science`, `2150`) |
| KPI cards render | Total Present, Late, Absent, Holiday | Computed dynamically from active year's `AttendanceMatrix` (seeded to 50, 20, 20, 16) |
| Matrix render | Cell code `P`, `L`, `A`, `H` or blank | Looked up from `AttendanceMatrix[selectedYear][month][day]` |
| Radio filter click | Highlighted status cells | Local `selectedFilter` state (`'P' | 'A' | 'L' | 'ALL'`) |
| Period dropdown change | Highlighted month / active year | Local `selectedPeriod` state (`April 2025` default) |
| Create New submit | Updated cell and KPI totals | Form input validated against calendar days for chosen month/year |
| CSV download | `.csv` file download | Serialized from active year's `AttendanceMatrix` in browser |

**Key invariants**:
- Initial seeded counts for 2025 must sum to exactly 50 `P`, 20 `L`, 20 `A`, and 16 `H`, and must match the visible cells in rows 1 to 22 of the reference screenshot.
- Invalid calendar dates (for example February 30 or April 31) must be rejected in the Create New form and left blank in the matrix.
- KPI card totals must always be derived from the matrix state rather than stored separately, so edits never go out of sync.

**Security model**:
- Client side prototype only with no authentication, no persisted PII, and no backend endpoints.

**Critical test scenarios**:
- Happy path: Initial load displays 50 Present, 20 Late, 20 Absent, 16 Holiday, and all 12 months with rows 1 to 31, verifies **AC-1**, **AC-3**, **AC-4**.
- Filter and period interaction: Selecting `Absent` emphasizes `A` cells and changing `April 2025` updates the highlighted column, verifies **AC-5**.
- Add attendance mutation: Submitting `+ Create New` with a valid date updates the matrix cell and increments the matching KPI card, verifies **AC-6**.
- Invalid date guard: Submitting February 30 in `+ Create New` shows an inline validation error without mutating state, verifies **AC-6**.
- Tab and export flows: Switching tabs renders `Profile`, `Academic Information`, and `Student Behaviour` views, and clicking Download generates a valid CSV file, verifies **AC-2**, **AC-3**.

## Build plan

1. Scaffold the Vite, React, TypeScript, Tailwind CSS, shadcn/ui, and Lucide React project structure in `dashy`, including print stylesheet rules and theme tokens, satisfies **AC-1**, **AC-7**.
2. Create typed student, attendance, and navigation seed data matching the screenshot's visible matrix and exact KPI counts (50, 20, 20, 16), satisfies **AC-3**, **AC-4**.
3. Build the responsive app shell (collapsible LMSTICK sidebar with 15 items and pinned Log Out, top search bar, admin profile, and notification badges), satisfies **AC-1**, **AC-7**.
4. Build the Students Details header, breadcrumb, 4 interactive tabs (`Profile`, `Academic Information`, `Attendance`, `Student Behaviour`), and Student Profile card with Print and CSV export actions, satisfies **AC-2**, **AC-3**.
5. Build the KPI summary cards, attendance legend, interactive radio filter (`Present`, `Absent`, `Late`), period selector (`April 2025`), and 31 by 12 attendance matrix table, satisfies **AC-4**, **AC-5**, **AC-7**.
6. Build the `+ Create New` modal dialog with calendar date validation that updates the attendance matrix and KPI totals live, satisfies **AC-6**.

## Consequences

**Positive**:
- Zero backend setup lets us ship a fast, responsive, interactive dashboard immediately.
- Derived KPI totals prevent state drift between the summary cards and the 12 month matrix.
- Typed data structures and modular components allow easy API integration later.

**Negative / tradeoffs**:
- Changes made via `+ Create New` live in browser memory and reset on page refresh unless local storage persistence is added later.
- Bundle includes shadcn/ui Radix primitives, which adds slight initial setup compared to plain HTML elements.

**Neutral**:
- Other sidebar items (`Dashboard`, `Academics`, `Exam`, and so on) will render clean placeholder views when clicked so navigation feels complete without building 15 separate modules.

## Follow-up

- [ ] Optionally persist attendance edits to `localStorage` or connect to a backend REST API in a future enhancement.
- [ ] Run `/develop` to scaffold the React project and implement this spec.

## References

**Project sources**:
- Uploaded reference screenshot (`media_1796228669543_433f29e8.webp`)
- `eventstrack-dashboard-design` skill (`.gemini/config/skills/eventstrack-dashboard-design/SKILL.md`)

**Practices & standards**:
- Derived state for summary KPIs to avoid stale counts
- Accessible UI primitives via shadcn/ui and Radix
