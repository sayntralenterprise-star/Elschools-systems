import { ACADEMIC_SUBJECTS, BEHAVIOUR_RECORDS } from '@/data/mockAttendance'
import type { StudentProfile } from '@/types/attendance'

export function StudentProfileTabView({ student }: { student: StudentProfile }) {
  const details = [
    { label: 'Full Name', value: student.name },
    { label: 'Student ID', value: student.id },
    { label: 'Department', value: student.department },
    { label: 'Grade & Section', value: `${student.grade} (${student.section})` },
    { label: 'Roll Number', value: student.rollNumber },
    { label: 'Admission Date', value: student.admissionDate },
    { label: 'Email', value: student.email },
    { label: 'Phone', value: student.phone },
    { label: 'Guardian', value: `${student.guardianName} (${student.guardianPhone})` },
    { label: 'Address', value: student.address },
  ]

  return (
    <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {details.map((item) => (
        <div
          key={item.label}
          className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-4 py-3"
        >
          <dt className="text-[11px] font-medium text-[var(--color-muted)]">{item.label}</dt>
          <dd className="mt-1 text-xs font-semibold text-[var(--color-ink)]">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function AcademicInformationTabView({ student }: { student: StudentProfile }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] px-4 py-3">
          <p className="text-xs text-[var(--color-muted)]">Current GPA</p>
          <p className="mt-1 text-xl font-semibold text-[var(--color-ink)]">{student.gpa}</p>
        </div>
        <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] px-4 py-3">
          <p className="text-xs text-[var(--color-muted)]">Credits Completed</p>
          <p className="mt-1 text-xl font-semibold text-[var(--color-ink)]">
            {student.creditsCompleted} / {student.totalCredits}
          </p>
        </div>
        <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-muted)] px-4 py-3">
          <p className="text-xs text-[var(--color-muted)]">Academic Standing</p>
          <p className="mt-1 text-xl font-semibold text-[var(--color-accent)]">Honors</p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
              <th scope="col" className="px-4 py-2.5 font-semibold text-[var(--color-ink)]">
                Course Code
              </th>
              <th scope="col" className="px-4 py-2.5 font-semibold text-[var(--color-ink)]">
                Subject
              </th>
              <th scope="col" className="px-4 py-2.5 font-semibold text-[var(--color-ink)]">
                Instructor
              </th>
              <th scope="col" className="px-4 py-2.5 font-semibold text-[var(--color-ink)]">
                Score
              </th>
              <th scope="col" className="px-4 py-2.5 font-semibold text-[var(--color-ink)]">
                Grade
              </th>
            </tr>
          </thead>
          <tbody>
            {ACADEMIC_SUBJECTS.map((subject) => (
              <tr
                key={subject.code}
                className="border-b border-[var(--color-border-subtle)] last:border-b-0"
              >
                <td className="px-4 py-2.5 font-medium text-[var(--color-muted)]">{subject.code}</td>
                <td className="px-4 py-2.5 font-medium text-[var(--color-ink)]">{subject.name}</td>
                <td className="px-4 py-2.5 text-[var(--color-body)]">{subject.teacher}</td>
                <td className="px-4 py-2.5 text-[var(--color-body)]">{subject.score}%</td>
                <td className="px-4 py-2.5 font-semibold text-[var(--color-accent)]">
                  {subject.grade}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function StudentBehaviourTabView() {
  return (
    <div className="space-y-3">
      {BEHAVIOUR_RECORDS.map((record) => (
        <div
          key={record.id}
          className="flex flex-col justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] p-4 sm:flex-row sm:items-center"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-accent)]">
                {record.category}
              </span>
              <time dateTime={record.date} className="text-[11px] text-[var(--color-muted)]">
                {record.date}
              </time>
            </div>
            <p className="text-xs text-[var(--color-body)]">{record.note}</p>
            <p className="text-[11px] text-[var(--color-muted)]">Recorded by {record.recordedBy}</p>
          </div>
          <span className="shrink-0 text-sm font-semibold text-[var(--color-ink)]">
            {record.points} pts
          </span>
        </div>
      ))}
    </div>
  )
}
