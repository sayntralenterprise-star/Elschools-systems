import { useMemo, useState, type FormEvent } from 'react'
import { AlertTriangle, CheckCircle2, Clock, DoorOpen, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  SlideOver,
  SlideOverContent,
  SlideOverDescription,
  SlideOverHeader,
  SlideOverTitle,
} from '@/components/ui/slide-over'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSchoolConfig } from '@/context/SchoolConfigContext'
import {
  INITIAL_TIMETABLE_SLOTS,
  TIMETABLE_PERIODS,
  TIMETABLE_ROOMS,
  TIMETABLE_WEEKDAYS,
  type TimetableSlot,
  type Weekday,
} from '@/data/mockSchoolCore'
import { cn } from '@/lib/utils'

interface ClashInfo {
  key: string
  type: 'Teacher Clash' | 'Room Clash'
  day: Weekday
  period: string
  resource: string
  slotIds: string[]
  classes: string[]
}

const CLASSES = [
  'Grade 11 - Science',
  'Grade 12 - Science',
  'Grade 11 - Commerce',
  'Grade 10 - Science',
] as const

const TEACHERS = [
  'Dr. Alan Grant',
  'Prof. Marie Reid',
  'Mr. David Park',
  'Mrs. Rachel Stone',
  'Ms. Hannah Patel',
] as const

function detectClashes(slots: TimetableSlot[]): {
  clashes: ClashInfo[]
  clashingSlotIds: Set<string>
} {
  const teacherMap = new Map<string, TimetableSlot[]>()
  const roomMap = new Map<string, TimetableSlot[]>()

  for (const slot of slots) {
    const tKey = `${slot.day}|${slot.period}|${slot.teacher}`
    teacherMap.set(tKey, [...(teacherMap.get(tKey) ?? []), slot])

    const rKey = `${slot.day}|${slot.period}|${slot.room}`
    roomMap.set(rKey, [...(roomMap.get(rKey) ?? []), slot])
  }

  const clashes: ClashInfo[] = []
  const clashingSlotIds = new Set<string>()

  for (const [key, group] of teacherMap.entries()) {
    const firstSlot = group[0]
    if (group.length > 1 && firstSlot) {
      group.forEach((s) => clashingSlotIds.add(s.id))
      clashes.push({
        key: `T-${key}`,
        type: 'Teacher Clash',
        day: firstSlot.day,
        period: firstSlot.period,
        resource: firstSlot.teacher,
        slotIds: group.map((s) => s.id),
        classes: group.map((s) => s.classLevel),
      })
    }
  }

  for (const [key, group] of roomMap.entries()) {
    const firstSlot = group[0]
    if (group.length > 1 && firstSlot) {
      group.forEach((s) => clashingSlotIds.add(s.id))
      clashes.push({
        key: `R-${key}`,
        type: 'Room Clash',
        day: firstSlot.day,
        period: firstSlot.period,
        resource: firstSlot.room,
        slotIds: group.map((s) => s.id),
        classes: group.map((s) => s.classLevel),
      })
    }
  }

  return { clashes, clashingSlotIds }
}

export function TimetableModule({ onNotice }: { onNotice: (message: string) => void }) {
  const { school } = useSchoolConfig()
  const classOptions = useMemo(
    () =>
      Array.from(
        new Set([...school.classLevels.map((lvl) => `${lvl} - Science`), ...CLASSES])
      ),
    [school.classLevels]
  )
  const [slots, setSlots] = useState<TimetableSlot[]>(INITIAL_TIMETABLE_SLOTS)
  const [selectedClass, setSelectedClass] = useState<string>('Grade 11 - Science')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  // Form state
  const [day, setDay] = useState<Weekday>('Monday')
  const [period, setPeriod] = useState<string>(TIMETABLE_PERIODS[0])
  const [classLevel, setClassLevel] = useState<string>(CLASSES[0])
  const [subject, setSubject] = useState('Physics')
  const [teacher, setTeacher] = useState<string>(TEACHERS[0])
  const [room, setRoom] = useState<string>(TIMETABLE_ROOMS[0])
  const [kind, setKind] = useState<'Lesson' | 'Exam'>('Lesson')

  const { clashes, clashingSlotIds } = useMemo(() => detectClashes(slots), [slots])

  const liveModalConflicts = useMemo(() => {
    const conflicts: string[] = []
    for (const s of slots) {
      if (editingId && s.id === editingId) continue
      if (s.day === day && s.period === period) {
        if (s.teacher === teacher) {
          conflicts.push(`Teacher ${teacher} is already booked in ${s.classLevel} (${s.room}).`)
        }
        if (s.room === room) {
          conflicts.push(`Room ${room} is already occupied by ${s.classLevel} (${s.subject}).`)
        }
      }
    }
    return conflicts
  }, [slots, editingId, day, period, teacher, room])

  const openCreate = () => {
    setEditingId(null)
    setDay('Monday')
    setPeriod(TIMETABLE_PERIODS[0])
    setClassLevel(selectedClass === 'ALL' ? CLASSES[0] : selectedClass)
    setSubject('Physics')
    setTeacher(TEACHERS[0])
    setRoom(TIMETABLE_ROOMS[0])
    setKind('Lesson')
    setModalOpen(true)
  }

  const openEdit = (slot: TimetableSlot) => {
    setEditingId(slot.id)
    setDay(slot.day)
    setPeriod(slot.period)
    setClassLevel(slot.classLevel)
    setSubject(slot.subject)
    setTeacher(slot.teacher)
    setRoom(slot.room)
    setKind(slot.kind)
    setModalOpen(true)
  }

  const handleSaveSlot = (e: FormEvent) => {
    e.preventDefault()
    if (editingId) {
      setSlots((prev) =>
        prev.map((s) =>
          s.id === editingId
            ? { ...s, day, period, classLevel, subject, teacher, room, kind }
            : s
        )
      )
      onNotice(`Updated ${subject} slot on ${day} (${period}).`)
    } else {
      const nextId = `TT-${slots.length + 1}`
      setSlots((prev) => [
        ...prev,
        { id: nextId, day, period, classLevel, subject, teacher, room, kind },
      ])
      onNotice(`Scheduled ${subject} for ${classLevel} on ${day} (${period}).`)
    }
    setModalOpen(false)
  }

  const handleDeleteSlot = (id: string) => {
    setSlots((prev) => prev.filter((s) => s.id !== id))
    onNotice('Removed timetable slot.')
  }

  const visibleSlots =
    selectedClass === 'ALL' ? slots : slots.filter((s) => s.classLevel === selectedClass)
  const examSlots = slots.filter((s) => s.kind === 'Exam')

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--color-ink)]">
            Timetable & Scheduling
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Manage weekly lessons, teacher & room allocations, examination schedules, and automatic clash detection.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter timetable by class"
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="h-9 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-ink)]"
          >
            <option value="ALL">All Classes</option>
            {classOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <Button type="button" variant="primary" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            Add Slot
          </Button>
        </div>
      </div>

      {/* Clash Detection Banner */}
      {clashes.length > 0 ? (
        <div
          role="alert"
          className="rounded-[var(--radius-lg)] border border-[#FCA5A5] bg-[var(--color-danger-soft)] p-4"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-danger)]">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            {clashes.length} Scheduling Clash{clashes.length > 1 ? 'es' : ''} Detected
          </div>
          <ul className="mt-2 space-y-1.5">
            {clashes.map((clash) => (
              <li
                key={clash.key}
                className="flex flex-wrap items-center justify-between gap-2 rounded bg-[var(--color-surface)] px-3 py-2 text-xs"
              >
                <span className="text-[var(--color-ink)]">
                  <strong>{clash.type}:</strong> {clash.resource} on{' '}
                  <strong>
                    {clash.day} ({clash.period})
                  </strong>{' '}
                  across {clash.classes.join(' & ')}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const target = slots.find((s) => s.id === clash.slotIds[1])
                    if (target) openEdit(target)
                  }}
                >
                  Resolve Clash
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-xs font-medium text-[#15803D]">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          No teacher or room scheduling clashes detected.
        </div>
      )}

      {/* Main Timetable Tabs */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5">
        <Tabs defaultValue="weekly">
          <TabsList>
            <TabsTrigger value="weekly">Weekly Lesson Grid</TabsTrigger>
            <TabsTrigger value="exams">Examination Schedule ({examSlots.length})</TabsTrigger>
            <TabsTrigger value="rooms">Rooms & Teachers</TabsTrigger>
          </TabsList>

          <TabsContent value="weekly">
            <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border-subtle)]">
              <table className="w-full table-fixed border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-muted)]">
                    <th className="w-24 px-2.5 py-3 font-semibold text-[var(--color-ink)]">Period</th>
                    {TIMETABLE_WEEKDAYS.map((wd) => (
                      <th key={wd} className="px-2.5 py-3 font-semibold text-[var(--color-ink)]">
                        {wd}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {TIMETABLE_PERIODS.map((p) => (
                    <tr
                      key={p}
                      className="border-b border-[var(--color-border-subtle)] last:border-b-0"
                    >
                      <th
                        scope="row"
                        className="bg-[var(--color-surface-stripe)] px-2.5 py-3 font-medium text-[var(--color-muted)]"
                      >
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 shrink-0" />
                          <span className="truncate">{p}</span>
                        </span>
                      </th>
                      {TIMETABLE_WEEKDAYS.map((wd) => {
                        const cellSlots = visibleSlots.filter(
                          (s) => s.day === wd && s.period === p
                        )
                        return (
                          <td key={`${wd}-${p}`} className="p-1.5 align-top">
                            {cellSlots.length === 0 ? (
                              <div className="rounded border border-dashed border-[var(--color-border-subtle)] py-3 text-center text-[10px] text-[var(--color-muted)]/60">
                                Free
                              </div>
                            ) : (
                              <div className="space-y-1.5">
                                {cellSlots.map((slot) => {
                                  const isClash = clashingSlotIds.has(slot.id)
                                  return (
                                    <div
                                      key={slot.id}
                                      onClick={() => openEdit(slot)}
                                      role="button"
                                      tabIndex={0}
                                      onKeyDown={(e) => e.key === 'Enter' && openEdit(slot)}
                                      className={cn(
                                        'cursor-pointer rounded-[var(--radius-sm)] border p-2 transition-colors',
                                        isClash
                                          ? 'border-[var(--color-danger)] bg-[var(--color-danger-soft)]'
                                          : slot.kind === 'Exam'
                                            ? 'border-[#F59E0B] bg-[#FEF3C7]/60'
                                            : 'border-[var(--color-border-subtle)] bg-[var(--color-accent-soft)]/50 hover:bg-[var(--color-accent-soft)]'
                                      )}
                                    >
                                      <div className="flex items-center justify-between gap-1">
                                        <span className="font-bold text-[var(--color-ink)]">
                                          {slot.subject}
                                        </span>
                                        <span className="text-[10px] font-semibold text-[var(--color-accent)]">
                                          {slot.kind}
                                        </span>
                                      </div>
                                      <p className="mt-0.5 text-[10px] text-[var(--color-body)]">
                                        {slot.teacher}
                                      </p>
                                      <p className="text-[10px] text-[var(--color-muted)]">
                                        {slot.room} · {slot.classLevel}
                                      </p>
                                    </div>
                                  )
                                })}
                              </div>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>

          <TabsContent value="exams">
            <div className="space-y-2.5">
              {examSlots.map((ex) => (
                <div
                  key={ex.id}
                  className="flex flex-col justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-4 py-3 text-xs sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-bold text-[var(--color-ink)]">
                      {ex.subject} ({ex.classLevel})
                    </p>
                    <p className="text-[11px] text-[var(--color-muted)]">
                      Invigilator: {ex.teacher} · Venue: {ex.room}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
                      {ex.day} · {ex.period}
                    </span>
                    <Button type="button" size="sm" variant="outline" onClick={() => openEdit(ex)}>
                      Edit
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="rooms">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TIMETABLE_ROOMS.map((rm) => {
                const count = slots.filter((s) => s.room === rm).length
                return (
                  <div
                    key={rm}
                    className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-stripe)] px-4 py-3 text-xs"
                  >
                    <span className="flex items-center gap-2 font-semibold text-[var(--color-ink)]">
                      <DoorOpen className="h-4 w-4 text-[var(--color-accent)]" />
                      {rm}
                    </span>
                    <span className="text-[var(--color-muted)]">{count} booked slots</span>
                  </div>
                )
              })}
            </div>
          </TabsContent>
        </Tabs>
      </section>

      {/* Add / Edit Slot Slide-Over */}
      <SlideOver open={modalOpen} onOpenChange={setModalOpen}>
        <SlideOverContent size="md">
          <SlideOverHeader>
            <SlideOverTitle>{editingId ? 'Edit Timetable Slot' : 'Add Timetable Slot'}</SlideOverTitle>
            <SlideOverDescription>
              Assign a lesson or exam. Clashes with existing teachers or rooms are flagged live.
            </SlideOverDescription>
          </SlideOverHeader>

          <form onSubmit={handleSaveSlot} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Day</label>
                <select
                  value={day}
                  onChange={(e) => setDay(e.target.value as Weekday)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {TIMETABLE_WEEKDAYS.map((wd) => (
                    <option key={wd} value={wd}>
                      {wd}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Period</label>
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {TIMETABLE_PERIODS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Class</label>
                <select
                  value={classLevel}
                  onChange={(e) => setClassLevel(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {CLASSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Type</label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as 'Lesson' | 'Exam')}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  <option value="Lesson">Lesson</option>
                  <option value="Exam">Exam</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium">Subject</label>
              <input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Teacher</label>
                <select
                  value={teacher}
                  onChange={(e) => setTeacher(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {TEACHERS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Room</label>
                <select
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 text-xs"
                >
                  {TIMETABLE_ROOMS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {liveModalConflicts.length > 0 && (
              <div
                role="alert"
                className="rounded-[var(--radius-sm)] bg-[var(--color-danger-soft)] p-2.5 text-[11px] text-[var(--color-danger)]"
              >
                {liveModalConflicts.map((c, idx) => (
                  <p key={idx}>{c}</p>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              {editingId ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    handleDeleteSlot(editingId)
                    setModalOpen(false)
                  }}
                  className="text-[var(--color-danger)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              ) : (
                <span />
              )}

              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" variant="primary">
                  Save Slot
                </Button>
              </div>
            </div>
          </form>
        </SlideOverContent>
      </SlideOver>
    </div>
  )
}
